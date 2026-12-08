"""Several crops in one question: the best way to sell them all.

Each crop's own answer prices it alone, paying for its own trip. Crops taken to the same mandi can share a vehicle
(trips = ceil(total load / capacity)), so the best plan for all of them together can differ from each crop's own
best. Every assignment of the crops to the places each can be sold today (the mandis its own answer compared, and
the purchase centre while the government buys) is costed with the same formula as a single answer
(takehome.py), and the highest total take-home wins.

The plan leaves a crop's own advice only when that pays: by at least the same minimum gain per quintal that moving
to another mandi needs (costs.yaml decision.min_move_gain_rs_per_qtl), over the whole load. One trip goes to one
place: a trip calling at two mandis is not considered.
"""
import itertools
import math

from . import rules, takehome

SELLABLE = ("move", "sell_here", "sell_msp")   # a crop whose own answer says wait, or has no price, stays out
MAX_PLANS = 50_000                             # 4 crops x 9 places = 6,561; trimmed past this


def places(f: dict, ch: takehome.Charges) -> list[dict]:
    """Where one crop can be sold today: what it fetches there before transport (mandi charges taken off)."""
    q, out = f["qty_qtl"], []
    for o in f.get("options") or []:
        if o["unusual_price"] and o["market"] != f["compare_mandi"]:
            continue                             # never a trip on a price that looks like a slip, as in decide()
        gross = o["modal_price"] * q
        out.append({"key": o["market"], "market": o["market"], "kind": "mandi", "km": o["road_km"],
                    "price": o["modal_price"], "gross": gross,
                    "charges": gross * ch.commission_pct / 100 + (ch.hammali_rs_per_qtl + ch.weighing_rs_per_qtl) * q})
    c = f.get("msp_centre")
    if c and c.get("centre"):                    # a centre takes no commission; the state adds its allowance
        price = c["msp"] + c["allowance"]
        out.append({"key": f"centre:{c['centre']['name']}", "market": c["centre"]["name"], "kind": "centre",
                    "km": c["road_km"], "price": price, "gross": price * q, "charges": 0.0})
    return out


def own(f: dict, spots: list[dict]) -> dict | None:
    """The place the crop's own answer sends it."""
    key = f"centre:{f['msp_centre']['centre']['name']}" if f["action"] == "sell_msp" and (
        f.get("msp_centre") or {}).get("centre") else f["best_mandi"]
    return next((s for s in spots if s["key"] == key), None)


def cost(crops: list[dict], picks: tuple, fleet: dict, vehicle: str | None, together: bool = True) -> dict:
    """A plan's money: crops sent to one place share its trips (together), or each pays its own (not together).
    No vehicle named: the cheapest for each trip's load and distance, as in decide()."""
    groups: dict = {}
    for f, s in zip(crops, picks):
        groups.setdefault(s["key"] if together else (s["key"], f["crop"]), []).append((f, s))
    trips, rows = [], []
    for items in groups.values():
        qty, km = sum(f["qty_qtl"] for f, _ in items), items[0][1]["km"]
        v = fleet[vehicle] if vehicle else min(fleet.values(), key=lambda v: takehome.transport_cost(qty, v, km))
        paid = takehome.transport_cost(qty, v, km)
        trips.append({"place": items[0][1]["market"], "kind": items[0][1]["kind"], "km": km, "vehicle": v.key,
                      "trips": takehome.trips_needed(qty, v), "qty_qtl": qty, "transport": paid,
                      "crops": [f["crop"] for f, _ in items]})
        for f, s in items:                       # the trip's cost shared out by each crop's share of the load
            share = paid * f["qty_qtl"] / qty
            rows.append({"crop": f["crop"], "qty_qtl": f["qty_qtl"], "place": s["market"], "kind": s["kind"],
                         "km": s["km"], "price": s["price"], "gross": s["gross"], "charges": s["charges"],
                         "transport": share, "net": s["gross"] - s["charges"] - share})
    order = [f["crop"] for f in crops]
    rows.sort(key=lambda r: order.index(r["crop"]))
    return {"total": sum(r["net"] for r in rows), "rows": rows, "trips": trips}


def plan(crop_facts: list[dict], fleet: dict, vehicle: str | None = None) -> dict | None:
    """The best way to sell every crop of a question today. None with fewer than two crops to sell."""
    ch = takehome.charges()
    crops = [f for f in crop_facts if f.get("action") in SELLABLE]
    left = [{"crop": f["crop"], "why": f.get("action")} for f in crop_facts if f.get("action") not in SELLABLE]
    spots = [places(f, ch) for f in crops]
    mine = [own(f, s) for f, s in zip(crops, spots)]
    keep = [(f, s, m) for f, s, m in zip(crops, spots, mine) if s and m]
    if len(keep) < 2:
        return None
    crops, spots, mine = map(list, zip(*keep))
    while math.prod(map(len, spots)) > MAX_PLANS:  # drop each crop's weakest place until the search is small enough
        i = max(range(len(spots)), key=lambda i: len(spots[i]))
        spots[i] = sorted(spots[i], key=lambda s: s["gross"] - s["charges"], reverse=True)[:-1]
    checked, best = 0, None
    for picks in itertools.product(*spots):
        checked += 1
        c = cost(crops, picks, fleet, vehicle)
        if best is None or c["total"] > best["total"]:
            best = c
    alone = cost(crops, tuple(mine), fleet, vehicle, together=False)   # each crop as its own answer says, own trip
    advised = cost(crops, tuple(mine), fleet, vehicle)                 # the same places, sharing a trip where they meet
    qty = sum(f["qty_qtl"] for f in crops)
    min_gain = rules.load("costs")["decision"]["min_move_gain_rs_per_qtl"]
    pick = best if best["total"] - advised["total"] >= min_gain * qty else advised
    shown, by_itself = _round(pick), _round(alone)
    return {
        "plan": shown, "alone": by_itself, "plans_checked": checked, "qty_qtl": qty,
        "gain_vs_alone": shown["total"] - by_itself["total"],
        "differs": [r["place"] for r in pick["rows"]] != [r["place"] for r in advised["rows"]],
        "left_out": left, "assumed": True,
    }


def _round(c: dict) -> dict:
    """Whole rupees that add up on the page: each crop's take-home is its rounded parts' sum, the total theirs."""
    rows = []
    for r in c["rows"]:
        r = {**r, **{k: round(r[k]) for k in ("price", "gross", "charges", "transport")}, "km": round(r["km"])}
        rows.append({**r, "net": r["gross"] - r["charges"] - r["transport"]})
    return {"total": sum(r["net"] for r in rows), "rows": rows,
            "trips": [{**t, "transport": round(t["transport"]), "km": round(t["km"])} for t in c["trips"]]}
