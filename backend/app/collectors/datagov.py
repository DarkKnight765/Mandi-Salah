"""Today's mandi prices from the data.gov.in OGD API (Agmarknet feed).

Quirks handled here:
- The server may cap the page size below `limit`, so we advance by the number of records actually returned and stop
  on an empty page.
- The feed only serves the current day; history can't be backfilled. Missed days are lost, so this runs daily.
- Raw pages are saved before parsing.
"""
import json
import time
from datetime import datetime
from pathlib import Path

import httpx

from ..db import now_utc
from .http import request_with_retry

RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070"
URL = f"https://api.data.gov.in/resource/{RESOURCE_ID}"
SOURCE = "datagov"


def _key(name: str) -> str:
    """Field names have varied across versions of this feed (e.g. 'Min_x0020_Price'); normalise them."""
    return name.replace("_x0020_", "_").strip().lower()


def _num(v) -> float | None:
    try:
        return float(str(v).replace(",", "").strip())
    except (TypeError, ValueError):
        return None


def _iso_date(v: str) -> str | None:
    v = (v or "").strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(v, fmt).date().isoformat()
        except ValueError:
            continue
    return None


def normalize(rec: dict, pulled_at: str) -> dict | None:
    r = {_key(k): v for k, v in rec.items()}
    date = _iso_date(r.get("arrival_date", ""))
    market = (r.get("market") or "").strip()
    commodity = (r.get("commodity") or "").strip()
    if not (date and market and commodity):
        return None
    return {
        "date": date,
        "state": (r.get("state") or "").strip(),
        "district": (r.get("district") or "").strip(),
        "market": market,
        "market_id": None,
        "commodity": commodity,
        "variety": (r.get("variety") or "").strip(),
        "grade": (r.get("grade") or "").strip(),
        "min_price": _num(r.get("min_price")),
        "max_price": _num(r.get("max_price")),
        "modal_price": _num(r.get("modal_price")),
        "source": SOURCE,
        "pulled_at": pulled_at,
    }


def fetch(client: httpx.Client, api_key: str, *, state: str = "Uttar Pradesh", page_size: int = 1000,
          raw_dir: Path | None = None, sleep=None, pause: float = 3.0, save=None) -> list[dict]:
    """Return all of today's records for `state`, deduplicated on the price primary key.

    save: optional callable(rows) run after every page, so pages already fetched survive a later failure
    (today's prices can't be fetched again tomorrow). pause: seconds between pages; the API rate-limits bursts.
    """
    if not api_key:
        raise ValueError("DATAGOV_API_KEY is empty; add it to backend/.env")
    pulled_at = now_utc()
    retry_kw = {"sleep": sleep} if sleep else {}
    wait = sleep or time.sleep
    rows: dict[tuple, dict] = {}
    offset = 0
    while True:
        if offset:
            wait(pause)
        params = {"api-key": api_key, "format": "json", "offset": offset, "limit": page_size,
                  "filters[state.keyword]": state}
        # unattended daily run: be patient with the rate limit (about 2 min of backoff) before giving up
        resp = request_with_retry(client, "GET", URL, params=params, timeout=60, max_retries=6, **retry_kw)
        resp.raise_for_status()
        data = resp.json()
        records = data.get("records") or []
        if raw_dir:
            raw_dir.mkdir(parents=True, exist_ok=True)
            (raw_dir / f"offset_{offset:06d}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        if not records:
            break
        page = [r for r in (normalize(rec, pulled_at) for rec in records) if r]
        if save:
            save(page)
        for row in page:
            rows[(row["date"], row["market"], row["commodity"], row["variety"], row["grade"])] = row
        offset += len(records)
        total = int(data.get("total") or 0)
        if total and offset >= total:
            break
    return list(rows.values())
