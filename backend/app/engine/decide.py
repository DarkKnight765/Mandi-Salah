"""Slots -> the facts an answer is built from. Every number in an answer comes from here, never from the LLM.

Steps: locate the farmer -> each nearby mandi's latest price -> road km -> net take-home for the load -> rank.
"Move" only when the best mandi beats the nearest by at least the configured gain; otherwise sell at the nearest.
Then: would waiting HORIZON days beat selling now? (forecast.py, from past price moves at this mandi and season.)
"""
import math
from datetime import date, datetime, timedelta, timezone
from statistics import median

from . import forecast, geo, lookup, msp, rules, takehome, units

IST = timezone(timedelta(hours=5, minutes=30))
RADIUS_KM = 100        # straight line; farther mandis are rarely worth the trip
MAX_CANDIDATES = 8     # caps OSRM work per answer
UNUSUAL = 0.4          # a price more than 40% off the nearby median gets flagged for checking


def today_ist() -> date:
    return datetime.now(IST).date()


def decide(con, slots, *, today: date, origin: dict | None = None, client=None, rule_overrides: dict | None = None,
           baseline: str | None = None) -> dict:
    """slots must have crop and quantity. origin: {lat, lon, label, how}, else located from village/district.
    rule_overrides: trial values for the `decision` rules, used only by the backtest's calibration.
    baseline: the mandi every other is compared against (default: the nearest one), e.g. the mandi an official opened."""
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
    # nothing within reach is "no recent price near you", never a far-off mandi the farmer would not drive to
    cands = [p for p in prices if p["straight_km"] <= RADIUS_KM][:MAX_CANDIDATES]
    district = district or (cands[0]["district"] if cands else None)
    msp_info = msp.msp_status(slots.crop, today, slots.variety, district)
    if not cands:
        return {**base, "action": "no_price", "msp": msp_info}

    km = geo.road_km(con, client, origin, cands)
    # Like for like: judge every mandi on one variety-and-grade class, the one the farmer's nearest mandi trades
    # (of its classes, the one most nearby mandis also report). A mandi whose "Paddy(Common)" rows are Basmati is
    # not a better offer for common paddy, so a mandi without that class drops out of the comparison.
    nearest_p = next((p for p in cands if p["market"] == baseline), None) or min(cands, key=lambda p: km[p["market"]][0])
    reach = lambda c: sum(c in p["classes"] for p in cands)
    cls = max(nearest_p["classes"], key=lambda c: (reach(c), nearest_p["class_rows"][c], c))
    cands = [{**p, "modal_price": p["classes"][cls], "price_class": lookup.class_label(cls)}
             for p in cands if cls in p["classes"]]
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
    nearest = next((o for o in options if o["market"] == baseline), None) or min(options, key=lambda o: o["road_km"])
    # never send a farmer on a trip on a price that looks like a slip: a flagged mandi stays in the table, marked
    # "check this price", but is never the recommendation (the nearest mandi stays the baseline either way)
    best = next(o for o in ranked if not o["unusual_price"] or o is nearest)
    gain_q = best["net_per_qtl"] - nearest["net_per_qtl"]
    rule = {**rules.load("costs")["decision"], **(rule_overrides or {})}
    min_gain = rule["min_move_gain_rs_per_qtl"]
    move = best is not nearest and gain_q >= min_gain
    sell_at = best if move else nearest
    action = "move" if move else "sell_here"

    action, outlook = outlook_at(con, slots, sell_at, today, rule, action)

    return {
        **base,
        **outlook,
        "action": action,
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
        "price_class": sell_at["price_class"],     # the variety and grade every mandi was compared on
        "options": ranked,
    }


def outlook_at(con, slots, sell_at: dict, today: date, rule: dict, action: str = "sell_here") -> tuple[str, dict]:
    """Wait or sell now, judged at the mandi the load is sold at, from how its price moved at this time of year
    before. Returns the action (unchanged, or hold/store when waiting has paid often enough) and the outlook."""
    min_gain = rule["min_move_gain_rs_per_qtl"]
    # potato storage is a decision over weeks to months, so the waiting horizon is a calibrated rule, not fixed
    hold_days = int(rule.get("hold_horizon_days", forecast.HORIZON))
    hist = forecast.history(con, slots.crop, slots.variety, sell_at["market"], today, hold_days)
    out = forecast.outlook(con, slots.crop, slots.variety, sell_at["market"], today, horizon=hold_days, hist=hist)
    if not out:
        return action, {}
    econ = forecast.hold_economics(out, sell_at["modal_price"], slots.crop)
    outlook = {"hold_days": out["horizon"], "p10": round(econ["p10"]), "p50": round(econ["p50"]),
               "p90": round(econ["p90"]), "hold_cost": round(econ["hold_cost"]),
               "hold_wins": round(10 * econ["p_win"]), "hold_loses_pct": round(100 * (1 - econ["p_win"])),
               "hold_median_gain": round(econ["median_gain"]), "outlook_samples": out["n"],
               "outlook_pooled": out["pooled"]}
    if econ["p_win"] >= rule["min_hold_win_share"] and econ["median_gain"] >= min_gain:
        action = econ["mode"]
    # the calendar runs on the same history when its horizon matches (it does with today's rules)
    outlook["calendar"] = calendar(con, slots, sell_at, today, action, out["horizon"],
                                   hist if hold_days == forecast.HORIZON else None)
    outlook["sell_on"] = (today + timedelta(days=out["horizon"])).isoformat() if action in ("hold", "store") else None
    return action, outlook


def calendar(con, slots, sell_at: dict, today: date, action: str, hold_days: int, hist=None) -> dict | None:
    """Cells for the outlook calendar: actual prices for the past week, likely prices for the next 14 days
    (P10/P50/P90 applied to the latest price), and the days to sell on (none on the grid when the advised sale
    day lies beyond it; the answer then names the date)."""
    steps = forecast.path(con, slots.crop, slots.variety, sell_at["market"], today, forecast.HORIZON, hist=hist)
    if not steps:
        return None
    anchor = sell_at["modal_price"]
    names = lookup.commodity_names(slots.crop, slots.variety)
    past = con.execute(f"SELECT date, modal_price FROM prices WHERE market = ? AND commodity IN "
                       f"({','.join('?' * len(names))}) AND date BETWEEN ? AND ? AND modal_price > 0",
                       [sell_at["market"], *names, (today - timedelta(days=7)).isoformat(), today.isoformat()])
    recent: dict[str, list[float]] = {}
    for r in past:
        recent.setdefault(r["date"], []).append(r["modal_price"])
    if action in ("hold", "store"):
        window = [today + timedelta(days=hold_days)] if hold_days <= forecast.HORIZON else []
    else:  # sell this week: today through the coming Sunday
        window = [today + timedelta(days=i) for i in range(0, 7 - today.weekday())]
    return {
        "market": sell_at["market"], "anchor_price": anchor, "anchor_date": sell_at["date"],
        "recent": [{"date": d, "price": round(median(v))} for d, v in sorted(recent.items())],
        "days": [{"date": (today + timedelta(days=s["h"])).isoformat(), "p10": round(anchor * math.exp(s["q10"])),
                  "p50": round(anchor * math.exp(s["q50"])), "p90": round(anchor * math.exp(s["q90"])),
                  "samples": s["n"]} for s in steps],
        "sell_window": [d.isoformat() for d in window],
    }
