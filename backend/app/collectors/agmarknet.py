"""Agmarknet 2.0 master data (mandi and district lists) from its open filters endpoint.

Only the filters endpoint is used. The price reports are captcha-gated and we don't try to get around that;
prices come from data.gov.in (live) and CEDA (history).
"""
import httpx

from .http import request_with_retry

FILTERS_URL = "https://api.agmarknet.gov.in/v1/daily-price-arrival/filters"
UP_STATE_ID = 34  # Agmarknet's own state id for Uttar Pradesh (not the census id)


def up_mandis(client: httpx.Client) -> list[dict]:
    resp = request_with_retry(client, "GET", FILTERS_URL, timeout=60)
    resp.raise_for_status()
    data = resp.json()["data"]
    districts = {d["id"]: d["district_name"].strip() for d in data["district_data"] if d.get("state_id") == UP_STATE_ID}
    out = []
    for m in data["market_data"]:
        if m.get("state_id") != UP_STATE_ID:
            continue
        out.append({
            "name": m["mkt_name"].strip(),
            "district": districts.get(m.get("district_id"), ""),
            "agmarknet_market_id": m["id"],
            "agmarknet_district_id": m.get("district_id"),
        })
    return sorted(out, key=lambda r: (r["district"], r["name"]))
