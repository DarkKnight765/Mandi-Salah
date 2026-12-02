"""Price and arrival history from the Ashoka CEDA Agri Market Data API (free, non-commercial, attribution required).

Docs: https://api.ceda.ashoka.edu.in/documentation/  (auth: Bearer <CEDA_API_KEY>)
Responses are wrapped as {"output": {"type", "message", "data": [...]}} (checked with a live key, 2 Dec 2026).
Quota: 40 requests an hour per key, so one call covers many districts, mandi lists are cached under
data/raw/ceda/, and the client paces itself and waits out the limit when it is hit.
"""
import json
import re
import time
from datetime import date
from pathlib import Path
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
    # CEDA allows 40 requests an hour per key (header ratelimit-policy: 40;w=3600, seen 2 Dec 2026)
    def __init__(self, api_key: str, client: httpx.Client | None = None, min_interval: float = 92.0,
                 raw_dir: Path | None = None, log=print, sleep=time.sleep):
        if not api_key:
            raise ValueError("CEDA_API_KEY is empty; add it to backend/.env")
        self.client = client or make_client(timeout=180)
        self.headers = {"Authorization": f"Bearer {api_key}"}
        self.min_interval, self.raw_dir, self.log, self.sleep = min_interval, raw_dir, log, sleep
        self._last = 0.0

    def _call(self, method: str, path: str, body: dict | None = None, raw_name: str | None = None,
              retries: int = 2) -> list[dict]:
        cached = self.raw_dir / raw_name if (self.raw_dir and raw_name) else None
        if cached and cached.exists():  # a raw response we already paid quota for
            return json.loads(cached.read_text(encoding="utf-8"))
        for _ in range(4):
            self.sleep(max(0.0, self.min_interval - (time.monotonic() - self._last)))
            self._last = time.monotonic()
            resp = request_with_retry(self.client, method, f"{BASE}/{path}", headers=self.headers, json=body,
                                      max_retries=retries, backoff=5.0, sleep=self.sleep)
            if resp.status_code != 429:
                break
            wait = int(resp.headers.get("retry-after", "600"))
            self.log(f"  CEDA hourly limit reached; waiting {wait // 60 + 1} min")
            self.sleep(wait + 5)
        if resp.status_code >= 400:
            raise RuntimeError(f"CEDA {path} -> HTTP {resp.status_code}: {resp.text[:300]}")
        data = resp.json()
        if isinstance(data, dict):  # live API wraps results: {"output": {"type", "message", "data": [...]}}
            data = data.get("output", data)
            data = data.get("data", data) if isinstance(data, dict) else data
        data = data if isinstance(data, list) else []
        if cached:
            cached.parent.mkdir(parents=True, exist_ok=True)
            cached.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        return data

    def commodities(self) -> list[dict]:
        return self._call("GET", "commodities", raw_name="commodities.json")

    def geographies(self) -> list[dict]:
        return self._call("GET", "geographies", raw_name="geographies.json")

    def markets(self, commodity_id: int, district_id: int, indicator: str = "price") -> list[dict]:
        return self._call("POST", "markets", {"commodity_id": commodity_id, "state_id": UP_STATE_ID,
                                              "district_id": district_id, "indicator": indicator},
                          raw_name=f"markets_{commodity_id}_{district_id}_{indicator}.json")

    def series(self, kind: str, commodity_id: int, district_ids: list[int], market_ids: list[int],
               start: date, end: date) -> list[dict]:
        """kind is 'prices' or 'quantities'. One call covers many districts (the API takes lists)."""
        return self._call("POST", kind, {"commodity_id": commodity_id, "state_id": UP_STATE_ID,
                                         "district_id": district_ids, "market_id": market_ids,
                                         "from_date": start.isoformat(), "to_date": end.isoformat()},
                          raw_name=f"{kind}_{commodity_id}_{start}_{end}_d{'-'.join(map(str, sorted(district_ids)))}.json",
                          retries=0)  # a heavy block that times out will time out again: split it, don't spend quota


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


def year_chunks(start: date, end: date, years: int = 1):
    cur = start
    while cur <= end:
        stop = min(date(cur.year + years - 1, 12, 31), end)
        yield cur, stop
        cur = date(stop.year + 1, 1, 1)


def fetch_block(ceda: CedaClient, kind: str, cid: int, district_ids: dict[str, int], mkts: dict[int, tuple[str, str]],
                a: date, b: date, log=print) -> list[dict]:
    """One series call; when CEDA's gateway times out on a heavy block, split it (years first, then districts) and
    retry the halves. Every piece has its own raw cache file, so a later run never refetches a finished piece."""
    names = sorted(district_ids)
    try:
        return ceda.series(kind, cid, [district_ids[n] for n in names],
                           [m for m, (_, d) in mkts.items() if d in district_ids], a, b)
    except RuntimeError as e:
        if not any(f"HTTP {code}" in str(e) for code in (502, 503, 504)):
            raise
        if b.year > a.year:
            cut = date(a.year + (b.year - a.year + 1) // 2 - 1, 12, 31)
            log(f"  CEDA timed out on {a.year}-{b.year}; splitting the years")
            return (fetch_block(ceda, kind, cid, district_ids, mkts, a, cut, log)
                    + fetch_block(ceda, kind, cid, district_ids, mkts, date(cut.year + 1, 1, 1), b, log))
        if len(names) > 1:
            half = len(names) // 2
            log(f"  CEDA timed out on {len(names)} districts for {a.year}; splitting the districts")
            return (fetch_block(ceda, kind, cid, {n: district_ids[n] for n in names[:half]}, mkts, a, b, log)
                    + fetch_block(ceda, kind, cid, {n: district_ids[n] for n in names[half:]}, mkts, a, b, log))
        raise


def backfill(ceda: CedaClient, start: date, end: date, crops: list[str] | None = None,
             districts: list[str] | None = None, log=print, kinds=("prices",), years_per_call: int = 1):
    """Yield ('prices'|'quantities', rows): one call per crop, kind and block of years, covering all districts."""
    commodity_items = ceda.commodities()
    district_ids = up_districts(ceda.geographies(), districts or DEMO_DISTRICTS)
    log(f"CEDA: {len(district_ids)} districts matched: {', '.join(sorted(district_ids))}")
    for crop in crops or list(COMMODITIES):
        cid = find_commodity_id(commodity_items, COMMODITIES[crop])
        mkts: dict[int, tuple[str, str]] = {}          # market_id -> (market name, district)
        for dname, did in sorted(district_ids.items()):
            for m in ceda.markets(cid, did, "price"):
                mkts[int(m["market_id"])] = (str(m.get("market_name", m["market_id"])).strip(), dname)
        if not mkts:
            continue
        for a, b in year_chunks(start, end, years_per_call):
            for kind in kinds:
                pulled = now_utc()
                got = [r for r in fetch_block(ceda, kind, cid, district_ids, mkts, a, b, log)
                       if r.get("market_id") is not None and int(r["market_id"]) in mkts]
                if kind == "prices":
                    rows = [{"date": r["date"][:10], "state": "Uttar Pradesh", "district": mkts[int(r["market_id"])][1],
                             "market": mkts[int(r["market_id"])][0], "market_id": int(r["market_id"]),
                             "commodity": crop, "variety": "", "grade": "", "min_price": r.get("min_price"),
                             "max_price": r.get("max_price"), "modal_price": r.get("modal_price"),
                             "source": SOURCE, "pulled_at": pulled} for r in got]
                else:
                    rows = [{"date": r["date"][:10], "market": mkts[int(r["market_id"])][0],
                             "market_id": int(r["market_id"]), "commodity": crop, "quantity": r.get("quantity"),
                             "unit": QUANTITY_UNIT, "source": SOURCE, "pulled_at": pulled} for r in got]
                log(f"CEDA {crop} {a.year}-{b.year} {kind}: {len(rows)} rows from {len(mkts)} mandis")
                yield kind, rows
