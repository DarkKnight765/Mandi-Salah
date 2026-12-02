"""Price and arrival history from the Ashoka CEDA Agri Market Data API (free, non-commercial, attribution required).

Docs: https://api.ceda.ashoka.edu.in/documentation/  (auth: Bearer <CEDA_API_KEY>)
The /geographies and /commodities response shapes aren't in the docs; the parsers below accept the likely field
names and fail loudly if none match, so check them the first time the key is used.
"""
import re
from datetime import date
from typing import Iterable

import httpx

from ..db import now_utc
from ..engine.places import district_key
from .http import make_client, request_with_retry

BASE = "https://api.ceda.ashoka.edu.in/v1/agmarknet"
SOURCE = "ceda"
UP_STATE_ID = 9  # census state id for Uttar Pradesh
QUANTITY_UNIT = "as published by CEDA (unverified; Agmarknet reports arrivals in tonnes)"

# our crop name -> acceptable CEDA commodity names, most specific first
COMMODITIES = {
    "Potato": ["potato"],
    "Paddy": ["paddy(dhan)(common)", "paddy(common)", "paddy"],
    "Wheat": ["wheat"],
    "Mustard": ["mustard"],
    "Onion": ["onion"],
}

# demo region (Lucknow division and neighbours) plus the main potato belt; census 2011 names and later renames
DEMO_DISTRICTS = ["Lucknow", "Barabanki", "Sitapur", "Unnao", "Rae Bareli", "Hardoi", "Kheri", "Faizabad",
                  "Ayodhya", "Sultanpur", "Kanpur Nagar", "Agra", "Farrukhabad", "Kannauj"]


class CedaClient:
    def __init__(self, api_key: str, client: httpx.Client | None = None):
        if not api_key:
            raise ValueError("CEDA_API_KEY is empty; add it to backend/.env")
        self.client = client or make_client(timeout=120)
        self.headers = {"Authorization": f"Bearer {api_key}"}

    def _call(self, method: str, path: str, body: dict | None = None) -> list[dict]:
        resp = request_with_retry(self.client, method, f"{BASE}/{path}", headers=self.headers, json=body)
        if resp.status_code >= 400:
            raise RuntimeError(f"CEDA {path} -> HTTP {resp.status_code}: {resp.text[:300]}")
        data = resp.json()
        if isinstance(data, dict):  # live API wraps results: {"output": {"type", "message", "data": [...]}}
            data = data.get("output", data)
            data = data.get("data", data) if isinstance(data, dict) else data
        return data if isinstance(data, list) else []

    def commodities(self) -> list[dict]:
        return self._call("GET", "commodities")

    def geographies(self) -> list[dict]:
        return self._call("GET", "geographies")

    def markets(self, commodity_id: int, district_id: int, indicator: str = "price") -> list[dict]:
        return self._call("POST", "markets", {"commodity_id": commodity_id, "state_id": UP_STATE_ID,
                                              "district_id": district_id, "indicator": indicator})

    def series(self, kind: str, commodity_id: int, district_id: int, market_ids: list[int],
               start: date, end: date) -> list[dict]:
        """kind is 'prices' or 'quantities'."""
        return self._call("POST", kind, {"commodity_id": commodity_id, "state_id": UP_STATE_ID,
                                         "district_id": [district_id], "market_id": market_ids,
                                         "from_date": start.isoformat(), "to_date": end.isoformat()})


def market_key(name: str) -> str:
    """CEDA says 'Hargaon (Laharpur)', Agmarknet says 'Hargaon (Laharpur) APMC': compare letters only."""
    return re.sub(r"[^a-z]", "", re.sub(r"\bapmc\b", "", name.lower()))


def _pick(item: dict, *keys: str):
    for k in keys:
        if k in item and item[k] not in (None, ""):
            return item[k]
    raise KeyError(f"none of {keys} in {sorted(item)}")


def find_commodity_id(items: list[dict], candidates: list[str]) -> int:
    names = {str(_pick(i, "commodity_name", "name", "commodity")).strip().lower(): int(_pick(i, "commodity_id", "id"))
             for i in items}
    for cand in candidates:  # exact match first, so "potato" never resolves to "sweet potato"
        if cand in names:
            return names[cand]
    for cand in candidates:
        for name, cid in names.items():
            if name.startswith(cand):
                return cid
    raise LookupError(f"no CEDA commodity matches {candidates}")


def up_districts(items: list[dict], wanted: Iterable[str]) -> dict[str, int]:
    """Map district name -> census district id, for UP districts matching one of `wanted` (any spelling)."""
    wanted_keys = {district_key(w) for w in wanted}
    out = {}
    for i in items:
        state = int(_pick(i, "census_state_id", "state_id"))
        if state != UP_STATE_ID:
            continue
        name = str(_pick(i, "census_district_name", "district_name", "name")).strip()
        if district_key(name) in wanted_keys:
            out[name] = int(_pick(i, "census_district_id", "district_id", "id"))
    return out


def year_chunks(start: date, end: date):
    cur = start
    while cur <= end:
        stop = min(date(cur.year, 12, 31), end)
        yield cur, stop
        cur = date(cur.year + 1, 1, 1)


def backfill(ceda: CedaClient, start: date, end: date, crops: list[str] | None = None,
             districts: list[str] | None = None, log=print):
    """Yield ('prices'|'quantities', rows) batches for each crop, district and year."""
    commodity_items = ceda.commodities()
    district_ids = up_districts(ceda.geographies(), districts or DEMO_DISTRICTS)
    log(f"CEDA: {len(district_ids)} districts matched: {', '.join(sorted(district_ids))}")
    for crop in crops or list(COMMODITIES):
        cid = find_commodity_id(commodity_items, COMMODITIES[crop])
        for dname, did in sorted(district_ids.items()):
            mkts = {int(m["market_id"]): str(m.get("market_name", m["market_id"])).strip()
                    for m in ceda.markets(cid, did, "price")}
            if not mkts:
                continue
            for a, b in year_chunks(start, end):
                pulled = now_utc()
                prices = [{
                    "date": r["date"][:10], "state": "Uttar Pradesh", "district": dname,
                    "market": mkts.get(int(r["market_id"]), str(r["market_id"])), "market_id": int(r["market_id"]),
                    "commodity": crop, "variety": "", "grade": "",
                    "min_price": r.get("min_price"), "max_price": r.get("max_price"),
                    "modal_price": r.get("modal_price"), "source": SOURCE, "pulled_at": pulled,
                } for r in ceda.series("prices", cid, did, list(mkts), a, b) if r.get("market_id") is not None]
                qty = [{
                    "date": r["date"][:10], "market": mkts.get(int(r["market_id"]), str(r["market_id"])),
                    "market_id": int(r["market_id"]), "commodity": crop, "quantity": r.get("quantity"),
                    "unit": QUANTITY_UNIT, "source": SOURCE, "pulled_at": pulled,
                } for r in ceda.series("quantities", cid, did, list(mkts), a, b) if r.get("market_id") is not None]
                log(f"CEDA {crop} / {dname} / {a.year}: {len(prices)} prices, {len(qty)} quantities")
                yield "prices", prices
                yield "quantities", qty
