"""Officials' view of the live feed (data.gov.in): sales below MSP, prices out of line, and who reported.

A sale below MSP counts only while government buying is open for that crop and district: that is when the farmer
could have sold at MSP instead. It signals possible distress, not proof (quality, FAQ norms and moisture also move the
price), and the page says so.
"""
from datetime import date, timedelta
from statistics import median

from .engine import lookup, msp
from .engine.geo import haversine_km

UNUSUAL = 0.4          # same rule as the farmer answer: more than 40% off nearby mandis' median that day
NEAR_KM = 100          # "nearby" = within 100 km; a statewide median would flag geography (east UP potato is dearer)
MIN_PEERS = 3          # need this many other nearby mandis that day for a median worth comparing against

# stored commodity name -> (our crop, variety) for crops that have an MSP
MSP_COMMODITIES = {name: (key.split(":")[0], key.split(":")[1] if ":" in key else None)
                   for key, names in lookup.COMMODITY_NAMES.items() if key.split(":")[0] in ("paddy", "wheat", "mustard")
                   for name in names}


def build(con, today: date, days: int = 7) -> dict:
    since = today - timedelta(days=days - 1)
    rows = [dict(r) for r in con.execute(
        "SELECT p.date, p.market, p.district, p.commodity, p.variety, p.grade, p.modal_price, m.lat, m.lon "
        "FROM prices p LEFT JOIN mandis m ON m.name = p.market "
        "WHERE p.source = 'datagov' AND p.date BETWEEN ? AND ? AND p.modal_price > 0",
        (since.isoformat(), today.isoformat()))]

    # 1. sales below MSP
    below, considered = [], {}
    for r in rows:
        crop = MSP_COMMODITIES.get(r["commodity"])
        if not crop:
            continue
        st = msp.msp_status(crop[0], date.fromisoformat(r["date"]), crop[1], r["district"])
        if not st.get("has_msp") or not st.get("procurement_open"):
            continue
        considered.setdefault(crop[0], set()).add((r["date"], r["market"], r["variety"], r["grade"]))
        gap = st["msp_rs_per_qtl"] - r["modal_price"]
        if gap > 0:
            below.append({"crop": crop[0], "market": r["market"], "district": r["district"], "date": r["date"],
                          "variety": r["variety"], "modal_price": r["modal_price"], "msp": st["msp_rs_per_qtl"],
                          "gap": round(gap), "pct_below": round(100 * gap / st["msp_rs_per_qtl"], 1),
                          "buying_until": st["window"]["end"]})
    below.sort(key=lambda b: -b["gap"])
    msp_summary = {crop: {"sales": len(keys), "below": sum(1 for b in below if b["crop"] == crop),
                          "mandis_below": len({b["market"] for b in below if b["crop"] == crop}),
                          "median_gap": round(median([b["gap"] for b in below if b["crop"] == crop]))
                          if any(b["crop"] == crop for b in below) else 0}
                   for crop, keys in considered.items()}

    # 2. our crops' prices out of line with nearby mandis on the same day
    ours = {n: crop for crop, names in lookup.COMMODITY_NAMES.items() for n in names}
    by_day: dict[tuple, list] = {}
    for r in rows:
        if r["commodity"] in ours and r["lat"] is not None:
            by_day.setdefault((r["date"], r["commodity"]), []).append(r)
    unusual = []
    for (d, commodity), group in by_day.items():
        for g in group:
            peers = [x["modal_price"] for x in group if x["market"] != g["market"]
                     and haversine_km(g["lat"], g["lon"], x["lat"], x["lon"]) <= NEAR_KM]
            if len(peers) < MIN_PEERS:
                continue
            mid = median(peers)
            ratio = g["modal_price"] / mid
            if abs(ratio - 1) > UNUSUAL:
                unusual.append({"commodity": commodity, "market": g["market"], "district": g["district"], "date": d,
                                "modal_price": g["modal_price"], "nearby_median": round(mid), "peers": len(peers),
                                "ratio": round(ratio, 2)})
    unusual.sort(key=lambda u: -abs(u["ratio"] - 1))

    # 3. reporting: how many mandis sent prices each day, and for our crops. A day with no rows at all means our
    #    daily pull didn't run (a collected day always has hundreds of UP rows), so it is shown as not collected.
    reporting = []
    for i in range(days):
        d = (since + timedelta(days=i)).isoformat()
        day_rows = [r for r in rows if r["date"] == d]
        reporting.append({"date": d, "collected": bool(day_rows), "mandis": len({r["market"] for r in day_rows}),
                          "rows": len(day_rows),
                          "crops": {c: len({r["market"] for r in day_rows if ours.get(r["commodity"], "").startswith(c)})
                                    for c in ("potato", "paddy", "wheat", "mustard", "onion")}})

    latest = max((r["date"] for r in rows), default=None)
    return {"today": today.isoformat(), "since": since.isoformat(), "days": days, "latest_price_date": latest,
            "source": "Agmarknet via data.gov.in", "below_msp": below, "msp_summary": msp_summary,
            "unusual": unusual, "reporting": reporting}
