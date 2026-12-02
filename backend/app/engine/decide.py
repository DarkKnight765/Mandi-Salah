"""Slots -> the facts an answer is built from. Every number in an answer comes from here, never from the LLM.

Steps: locate the farmer -> each nearby mandi's latest price -> road km -> net take-home for the load -> rank.
"Move" only when the best mandi beats the nearest by at least the configured gain; otherwise sell at the nearest.
Hold/store advice needs the forecast (not built yet), so outlook is reported as unavailable until then.
"""
from datetime import date, datetime, timedelta, timezone
from statistics import median

from . import geo, lookup, msp, rules, takehome, units

IST = timezone(timedelta(hours=5, minutes=30))
RADIUS_KM = 100        # straight line; farther mandis are rarely worth the trip
MAX_CANDIDATES = 8     # caps OSRM work per answer
UNUSUAL = 0.4          # a price more than 40% off the nearby median gets flagged for checking


def today_ist() -> date:
    return datetime.now(IST).date()


def decide(con, slots, *, today: date, origin: dict | None = None, client=None) -> dict:
    """slots must have crop and quantity. origin: {lat, lon, label, how}, else located from village/district."""
    if slots.intent == "msp":
        return {"crop": slots.crop, "action": "msp_only", "today": today.isoformat(),
                "msp": msp.msp_status(slots.crop, today, slots.variety, slots.district)}
    qty = units.to_quintals(slots.quantity, slots.unit or "qtl")
    origin = origin or geo.locate(con, client, village=slots.village, district=slots.district)
    district = slots.district
    base = {"crop": slots.crop, "qty_qtl": qty, "origin": origin, "today": today.isoformat(),
            "window_days": lookup.WINDOW_DAYS}
    if not origin:
        return {**base, "action": "no_location", "msp": msp.msp_status(slots.crop, today, slots.variety, district)}

    prices = lookup.latest_prices(con, slots.crop, slots.variety, today)
    for p in prices:
        p["straight_km"] = geo.haversine_km(origin["lat"], origin["lon"], p["lat"], p["lon"])
    prices.sort(key=lambda p: p["straight_km"])
    cands = [p for p in prices if p["straight_km"] <= RADIUS_KM][:MAX_CANDIDATES] or prices[:3]
    district = district or (cands[0]["district"] if cands else None)
    msp_info = msp.msp_status(slots.crop, today, slots.variety, district)
    if not cands:
        return {**base, "action": "no_price", "msp": msp_info}

    km = geo.road_km(con, client, origin, cands)
    fleet, ch = takehome.vehicles(), takehome.charges()
    options = []
    for p in cands:
        dist, how = km[p["market"]]
        # no vehicle named: assume the cheapest one for this load and distance (flagged)
        v = fleet[slots.vehicle] if slots.vehicle else min(
            fleet.values(), key=lambda v: takehome.transport_cost(qty, v, dist))
        options.append({**p, **takehome.net_take_home(p["modal_price"], qty, v, dist, ch),
                        "distance_how": how, "vehicle": v.key})
    # Agmarknet has occasional entry slips (e.g. common paddy at 1.7x its neighbours). Flag, don't drop: it's real data.
    mid = median(o["modal_price"] for o in options)
    for o in options:
        o["unusual_price"] = len(options) >= 3 and abs(o["modal_price"] / mid - 1) > UNUSUAL
    ranked = takehome.rank(options)
    best, nearest = ranked[0], min(options, key=lambda o: o["road_km"])
    gain_q = best["net_per_qtl"] - nearest["net_per_qtl"]
    min_gain = rules.load("costs")["decision"]["min_move_gain_rs_per_qtl"]
    move = best is not nearest and gain_q >= min_gain
    sell_at = best if move else nearest

    return {
        **base,
        "action": "move" if move else "sell_here",
        "best_mandi": sell_at["market"],
        "compare_mandi": nearest["market"],
        "gain_per_qtl": round(gain_q) if move else 0,
        "gain_total": round(best["net_total"] - nearest["net_total"]) if move else 0,
        "msp": msp_info,
        "source": sell_at["source"],
        "price_date": date.fromisoformat(sell_at["date"]),
        "assumed": any(o["assumed"] for o in options) or not slots.vehicle,
        "vehicle_assumed": not slots.vehicle,
        "distance_estimated": any(o["distance_how"] == "estimate" for o in options),
        "price_check": sell_at["unusual_price"],   # the recommended mandi's price looks out of line: verify first
        "options": ranked,
    }
