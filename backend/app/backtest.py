"""Rolling-origin backtest: run the real engine on past dates with only what was known then, and compare the
farmer's realized take-home with the baseline of selling at the nearest mandi that same day.

    python -m app.backtest            (from backend/; writes data/evidence.json)

- Decision for a sale on day t: `decide()` sees prices up to t-1 only. A farmer deciding on the morning of t
  can't know t's prices (they publish that evening), so the decision never sees the price it is judged on.
- Realized sale: the first day the chosen mandi actually traded within SALE_WINDOW days of the sale date
  (t, or t + hold_days when the advice was to wait). Waiting also pays the holding cost the engine assumed.
- Baseline: the nearest mandi's first trading day within SALE_WINDOW days of t.
- Both sides pay the same assumed transport and mandi charges (costs.yaml), so the gap comes from the advice.
"""
import argparse
import json
from dataclasses import replace
from datetime import date, timedelta
from pathlib import Path
from statistics import mean, median

from . import db
from .config import settings
from .collectors.http import make_client
from .engine import geo, lookup, msp, rules, takehome
from .engine.decide import decide
from .language.slots import Slots

DISTRICTS = ["Lucknow", "Barabanki", "Sitapur", "Unnao", "Hardoi", "Rae Bareli"]
CROPS = ["potato", "paddy"]
MORE_CROPS = ["wheat", "mustard", "onion"]      # data.gov.in history only (Oct 2025 onward): reported on their own
QTY, VEHICLE = 40, "tractor_trolley"
SALE_WINDOW = 3


def realized(con, names: list[str], market: str, day: date, cls: str) -> tuple[str, float] | None:
    """The mandi's actual price for the compared variety-and-grade class on its first trading day in the window."""
    rows = con.execute(f"SELECT date, modal_price FROM prices WHERE market = ? AND commodity IN "
                       f"({','.join('?' * len(names))}) AND date BETWEEN ? AND ? AND modal_price > 0 "
                       f"AND variety || '|' || grade = ? ORDER BY date",
                       [market, *names, day.isoformat(), (day + timedelta(days=SALE_WINDOW)).isoformat(), cls]
                       ).fetchall()
    if not rows:
        return None
    first = rows[0]["date"]
    return first, median(r["modal_price"] for r in rows if r["date"] == first)


def typo(con, names: list[str], cls: str, day: str, price: float) -> bool:
    """A realized price the engine would call an entry slip: over twice or under half the UP-wide median for the same
    class that day (MSP crops only). A sale can't be valued at a typo (mustard: Banthara Rs 17,100, UP about 6,000)."""
    up = [r[0] for r in con.execute(f"SELECT modal_price FROM prices WHERE commodity IN ({','.join('?' * len(names))}) "
                                    f"AND date = ? AND modal_price > 0 AND variety || '|' || grade = ?",
                                    [*names, day, cls])]
    return lookup.slip_test(True, up)(price)


def run(con, client, crops=CROPS, districts=DISTRICTS, start=date(2022, 1, 1), end=date(2026, 11, 14),
        step=7, log=print, overrides: dict | None = None, skipped: list | None = None) -> list[dict]:
    """skipped: pass a list to leave out (and list there) decisions whose realized price is a likely typo."""
    v, ch = takehome.vehicles()[VEHICLE], takehome.charges()
    out = []
    for crop in crops:
        names = lookup.commodity_names(crop)
        for district in districts:
            origin = geo.locate(con, client, district=district)
            n0, t = len(out), start
            while origin and t <= end:
                f = decide(con, Slots(crop=crop, quantity=QTY, vehicle=VEHICLE, district=district),
                           today=t - timedelta(days=1), origin=origin, client=client, rule_overrides=overrides,
                           weigh_msp=False)
                if f.get("options"):
                    opts = {o["market"]: o for o in f["options"]}
                    near, pick = opts[f["compare_mandi"]], opts[f["best_mandi"]]
                    wait = f.get("hold_days", 0) if f["action"] in ("hold", "store") else 0
                    cls = next(c for c in opts[f["compare_mandi"]]["classes"]
                               if lookup.class_label(c) == near["price_class"])
                    base = realized(con, names, near["market"], t, cls)
                    sold = realized(con, names, pick["market"], t + timedelta(days=wait), cls)
                    if base and sold and skipped is not None and msp.msp_status(crop, t).get("has_msp") and any(
                            typo(con, names, cls, d, p) for d, p in (base, sold)):
                        skipped.append({"crop": crop, "district": district, "date": t.isoformat()})
                    elif base and sold:
                        net = lambda p, o: takehome.net_take_home(p, QTY, v, o["road_km"], ch)["net_per_qtl"]
                        strat = net(sold[1], pick) - (f["hold_cost"] if wait else 0)
                        out.append({"crop": crop, "district": district, "date": t.isoformat(), "action": f["action"],
                                    "price_class": near["price_class"],
                                    "sold_at": pick["market"], "sold_on": sold[0], "nearest": near["market"],
                                    "gain_per_qtl": round(strat - net(base[1], near), 1),
                                    "hold_wins": f.get("hold_wins"),
                                    # what the transport stress test needs to value the same sale at other costs
                                    "sold_price": sold[1], "sold_km": pick["road_km"], "near_price": base[1],
                                    "near_km": near["road_km"], "hold_cost": f["hold_cost"] if wait else 0})
                t += timedelta(days=step)
            log(f"  {crop} / {district}: {len(out) - n0} decisions evaluated")
    return out


def summarize(rows: list[dict]) -> dict:
    def stats(rs):
        g = [r["gain_per_qtl"] for r in rs]
        acted = [r["gain_per_qtl"] for r in rs if r["action"] != "sell_here"]
        return {"decisions": len(g), "mean_gain_per_qtl": round(mean(g), 1) if g else None,
                "median_gain_per_qtl": round(median(g), 1) if g else None,
                "advice_differed": len(acted),  # sell_here at the nearest mandi is the baseline itself
                "mean_gain_when_differed": round(mean(acted), 1) if acted else None,
                "median_gain_when_differed": round(median(acted), 1) if acted else None,
                "share_differed_and_won": round(sum(x > 0 for x in acted) / len(acted), 2) if acted else None,
                "share_differed_and_lost": round(sum(x < 0 for x in acted) / len(acted), 2) if acted else None,
                "mean_gain_per_load": round(mean(g) * QTY) if g else None}
    by = lambda key: {k: stats([r for r in rows if r[key] == k]) for k in sorted({r[key] for r in rows})}
    era = lambda r: ERAS[0] if r["date"] < ERA_SPLIT else ERAS[1]
    by_era = {e: stats([r for r in rows if era(r) == e]) for e in ERAS if any(era(r) == e for r in rows)}
    return {"overall": stats(rows), "by_era": by_era, "by_crop": by("crop"), "by_action": by("action"),
            "by_district": by("district")}


STRESS = (1.5, 2.0)


def stress(rows: list[dict], scales=STRESS) -> list[dict]:
    """Every gain rests on assumed transport costs. Keep each decision as made (with the assumed costs) and value both
    sides again as if a trip really cost 1.5x or 2x as much: does the advice still pay if our figure is too low?"""
    v, ch = takehome.vehicles()[VEHICLE], takehome.charges()
    out = []
    for k in scales:
        dear = replace(v, base_trip_rs=v.base_trip_rs * k, per_km_rs=v.per_km_rs * k)
        net = lambda price, km: takehome.net_take_home(price, QTY, dear, km, ch)["net_per_qtl"]
        again = [{**r, "gain_per_qtl": round(net(r["sold_price"], r["sold_km"]) - r["hold_cost"]
                                             - net(r["near_price"], r["near_km"]), 1)} for r in rows]
        out.append({"transport_cost_x": k, **summarize(again)["overall"]})
    return out


# history comes from two sources: CEDA up to Oct 2025 (one row per mandi-day), then data.gov.in's variety-level feed
ERA_SPLIT = "2025-10-15"
ERAS = ("Jan 2022 - Oct 2025 (CEDA history)", "Oct 2025 onward (data.gov.in, variety level)")


CALIBRATION = (date(2020, 1, 1), date(2021, 12, 31))   # tuned here; 2022 onwards is reported untouched
GRID = {"min_hold_win_share": [0.6, 0.75, 0.9, 1.01],          # 1.01 = never advise waiting
        "hold_horizon_days": [14, 30, 60],                       # potato storage pays over weeks to months, if at all
        "min_move_gain_rs_per_qtl": [20, 50, 10**9]}             # 10**9 = never advise another mandi


def calibrate(con, client, step=14, log=print) -> tuple[dict, list[dict]]:
    """Pick the decision rules on the calibration years only. Ties go to the more cautious setting."""
    table = []
    for share in GRID["min_hold_win_share"]:
        # never-wait makes the horizon irrelevant: evaluate it once
        for horizon in (GRID["hold_horizon_days"] if share <= 1 else GRID["hold_horizon_days"][:1]):
            for gain in GRID["min_move_gain_rs_per_qtl"]:
                o = {"min_hold_win_share": share, "hold_horizon_days": horizon, "min_move_gain_rs_per_qtl": gain}
                rows = run(con, client, start=CALIBRATION[0], end=CALIBRATION[1], step=step, log=lambda *_: None,
                           overrides=o)
                g = [r["gain_per_qtl"] for r in rows]
                table.append({**o, "decisions": len(g), "mean_gain_per_qtl": round(mean(g), 2) if g else None})
                log(f"  hold>={share} horizon {horizon}d move>={gain}: {len(g)} decisions, "
                    f"mean {table[-1]['mean_gain_per_qtl']}")
    scored = [t for t in table if t["mean_gain_per_qtl"] is not None]
    # ties go to the more cautious setting: stricter waiting, a bigger move bar, a shorter wait
    best = max(scored, key=lambda t: (t["mean_gain_per_qtl"], t["min_hold_win_share"], t["min_move_gain_rs_per_qtl"],
                                      -t["hold_horizon_days"]))
    return {k: best[k] for k in GRID}, table


def more(con, client, end: date, log=print) -> dict:
    """Wheat, mustard and onion: the same engine and baseline, on data.gov.in history only (Oct 2025 onward), so too
    short a history for an outlook (no waiting advice) and not mixed into the headline."""
    skipped: list = []
    rows = run(con, client, crops=MORE_CROPS, start=date.fromisoformat(ERA_SPLIT), end=end, log=log, skipped=skipped)
    return {"crops": MORE_CROPS, "period": [ERA_SPLIT, end.isoformat()], "generated_at": db.now_utc(),
            "summary": summarize(rows) if rows else None, "skipped_typos": len(skipped),
            "caveats": [
                "History for these crops starts in Oct 2025 (data.gov.in), so the outlook has no past seasons to go on: "
                "every decision is sell here or move, never wait.",
                "A decision is left out when either sale would be valued at a likely typo: over twice or under half "
                "the UP-wide median for the same variety and grade that day (wheat and mustard, which have an MSP; the "
                "engine already never recommends such a price). The potato and paddy results above do not apply this "
                "filter.",
                "Same load, vehicle, districts, assumed costs and caveats as above."]}


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="python -m app.backtest")
    p.add_argument("--from", dest="start", type=date.fromisoformat, default=date(2022, 1, 1))
    # default: the last sale day the data can judge, the latest price minus the waiting horizon and the sale window;
    # any later and a wait could not be valued, so only sales would be scored
    p.add_argument("--to", dest="end", type=date.fromisoformat, default=None)
    p.add_argument("--step", type=int, default=7)
    p.add_argument("--calibrate", action="store_true", help="tune the decision rules on 2020-21 and print them")
    p.add_argument("--out", type=Path, default=None, help="where to write the report (default data/evidence.json)")
    p.add_argument("--more-only", action="store_true", help="update only the wheat, mustard and onion section")
    a = p.parse_args(argv)
    if a.calibrate:
        with make_client(30) as client:
            best, table = calibrate(db.connect(), client)
        print("chosen on 2020-21:", best, "-> copy into data/rules/costs.yaml (decision) with this provenance")
        return 0
    con = db.connect()
    if a.end is None:
        latest = date.fromisoformat(con.execute("SELECT max(date) FROM prices").fetchone()[0])
        a.end = latest - timedelta(days=rules.load("costs")["decision"]["hold_horizon_days"] + SALE_WINDOW)
    path = a.out or settings.data_dir / "evidence.json"
    if a.more_only:
        report = json.loads(path.read_text(encoding="utf-8"))
        with make_client(30) as client:
            report["more_crops"] = more(con, client, a.end)
        path.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
        print(json.dumps(report["more_crops"]["summary"]["by_crop"], indent=1))
        print(f"wrote {path}")
        return 0
    with make_client(30) as client:
        rows = run(con, client, start=a.start, end=a.end, step=a.step)
        extra = more(con, client, a.end)
    report = {
        "generated_at": db.now_utc(), "period": [a.start.isoformat(), a.end.isoformat()], "step_days": a.step,
        "crops": CROPS, "districts": DISTRICTS, "load": {"qty_qtl": QTY, "vehicle": VEHICLE},
        "baseline": "sell at the nearest mandi (by road) on the same day",
        "data": "Agmarknet prices: CEDA Agri Market Data, Ashoka University (2019 to Oct 2025) and data.gov.in's "
                "variety-wise daily market prices (Oct 2025 onward)",
        "assumptions": "Transport, mandi charges and storage costs are placeholders from costs.yaml, applied to "
                       "both sides; the result shows the value of the advice, not of the cost figures.",
        "caveats": [
            "Decisions use prices up to the day before the sale; the sale is valued at the mandi's actual price "
            "on its first trading day within 3 days.",
            "Modal prices differ between mandis partly because of quality and variety. A farmer's own crop may not "
            "fetch the higher mandi's modal price, so gains from moving are an upper bound.",
            "Only mandis within 100 km of the district centre are considered; days without a recent nearby price "
            "are skipped, not guessed.",
            "Calibration used 2020-21 only; the reported years (2022 onward) were never used to choose a rule.",
            "Decisions from different districts can share the same mandis, so they are not fully independent.",
            "Mandis are compared on one variety and grade at a time (Basmati filed under common paddy is not a "
            "better offer for common paddy).",
            "History comes from two sources (CEDA to Oct 2025, then data.gov.in at variety level); results are shown "
            "for each.",
            "A mandi whose price is more than 40% off its neighbours' is never the recommendation (it may be an entry "
            "slip), so the advice is not credited with trips to suspicious prices.",
            "Waiting is advised only when it paid in at least 9 of 10 past cases at that time of year (chosen on "
            "2020-21); it is shown by action below.",
        ],
        "summary": summarize(rows) if rows else None,
        "transport_stress": {
            "what": "The same decisions, valued as if transport cost more than the assumed figure (both sides pay it).",
            "assumed_vehicle": {"key": VEHICLE, "base_trip_rs": takehome.vehicles()[VEHICLE].base_trip_rs,
                                "per_km_rs": takehome.vehicles()[VEHICLE].per_km_rs},
            "results": stress(rows) if rows else []},
        "more_crops": extra,
        "decisions": rows,
    }
    path.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(report["summary"], indent=1) if rows else "no decisions evaluated")
    print(f"wrote {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
