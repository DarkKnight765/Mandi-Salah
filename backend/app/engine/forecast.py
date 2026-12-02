"""Price outlook from history: how did this mandi's price move over the next N days at this time of year, before?

Method (deliberately simple, so it can be explained and backtested):
- take every past day t at the mandi within +/- SEASON_DAYS of today's calendar date, in any earlier year or earlier
  this year, whose N-day-ahead price is also known;
- the spread of those N-day price changes gives P10 / P50 / P90 for today's price;
- a pair counts only if t + N is on or before the decision date, so the outlook never sees the future.
Too few samples at one mandi -> pool all mandis for the crop (flagged). Still too few -> no outlook.
"""
import math
from datetime import date, timedelta

import numpy as np
import pandas as pd

from . import rules
from .lookup import commodity_names

HORIZON = 14
SEASON_DAYS = 21
MIN_SAMPLES = 30
GAP_FILL_DAYS = 3                  # weekends and mandi holidays
MAX_ABS_LOG = math.log(3)          # a 3x move in two weeks is a data slip, not a market move


def _series(rows) -> dict[str, pd.Series]:
    by: dict[str, dict] = {}
    for market, d, p in rows:
        by.setdefault(market, {}).setdefault(d, []).append(p)
    out = {}
    for market, days in by.items():
        s = pd.Series({pd.Timestamp(d): float(np.median(v)) for d, v in days.items()}).sort_index()
        out[market] = s.asfreq("D")
    return out


def _load(con, names: list[str], on: date, market: str | None) -> dict[str, pd.Series]:
    sql = (f"SELECT market, date, modal_price FROM prices WHERE commodity IN ({','.join('?' * len(names))}) "
           f"AND date <= ? AND modal_price > 0" + (" AND market = ?" if market else ""))
    return _series(con.execute(sql, [*names, on.isoformat(), *([market] if market else [])]).fetchall())


def changes(s: pd.Series, on: date, horizon: int) -> np.ndarray:
    """Log price changes over `horizon` days, from same-season days whose outcome was known by `on`."""
    if s.empty:
        return np.array([])
    fwd = s.ffill(limit=GAP_FILL_DAYS).shift(-horizon)
    r = np.log(fwd / s)
    r = r[r.index <= pd.Timestamp(on - timedelta(days=horizon))].dropna()
    dist = np.abs(r.index.day_of_year - on.timetuple().tm_yday)
    r = r[np.minimum(dist, 365 - dist) <= SEASON_DAYS]
    return r[np.abs(r) <= MAX_ABS_LOG].to_numpy()


def _history(con, crop, variety, market, on, horizon) -> tuple[list[pd.Series], bool]:
    """This mandi's series if it has enough same-season cases, else every mandi's (pooled)."""
    names = commodity_names(crop, variety)
    own = _load(con, names, on, market).get(market, pd.Series(dtype=float))
    if len(changes(own, on, horizon)) >= MIN_SAMPLES:
        return [own], False
    return list(_load(con, names, on, None).values()), True


def _all_changes(series: list[pd.Series], on: date, horizon: int) -> np.ndarray:
    parts = [changes(s, on, horizon) for s in series]
    return np.concatenate(parts) if parts else np.array([])


def outlook(con, crop: str, variety: str | None, market: str, on: date, horizon: int = HORIZON) -> dict | None:
    series, pooled = _history(con, crop, variety, market, on, horizon)
    r = _all_changes(series, on, horizon)
    if len(r) < MIN_SAMPLES:
        return None
    q10, q50, q90 = np.quantile(r, [0.1, 0.5, 0.9])
    return {"horizon": horizon, "n": int(len(r)), "pooled": pooled, "q10": float(q10), "q50": float(q50),
            "q90": float(q90), "returns": r}


def path(con, crop: str, variety: str | None, market: str, on: date, days: int = HORIZON) -> list[dict] | None:
    """The same method for each day 1..days ahead: the outlook calendar's cells."""
    series, _ = _history(con, crop, variety, market, on, days)
    out = []
    for h in range(1, days + 1):
        r = _all_changes(series, on, h)
        if len(r) < MIN_SAMPLES:
            return None
        q10, q50, q90 = np.quantile(r, [0.1, 0.5, 0.9])
        out.append({"h": h, "q10": float(q10), "q50": float(q50), "q90": float(q90), "n": int(len(r))})
    return out


def hold_economics(out: dict, price: float, crop: str) -> dict:
    """Waiting `horizon` days instead of selling now, per quintal, judged on every past case in the outlook.
    Potato is kept in cold storage (rent, in/out handling, weight loss); other crops at home (cost of waiting)."""
    c, h = rules.load("costs"), out["horizon"]
    commission = c["charges"]["commission_pct"] / 100
    if crop == "potato":
        cs = c["cold_storage"]["potato"]
        mode, loss = "store", cs["weight_loss_pct_per_month"] / 100 * h / 30
        cost = cs["rent_rs_per_qtl_month"] * h / 30 + cs["in_out_handling_rs_per_qtl"]
    else:
        mode, loss = "hold", 0.0
        cost = price * c["holding"]["interest_pct_per_month"] / 100 * h / 30
    future = price * np.exp(out["returns"]) * (1 - loss)
    gain = (future - price) * (1 - commission) - cost           # transport and handling are paid either way
    return {"mode": mode, "hold_cost": cost + price * loss, "p_win": float((gain > 0).mean()),
            "median_gain": float(np.median(gain)), "p10": price * math.exp(out["q10"]),
            "p50": price * math.exp(out["q50"]), "p90": price * math.exp(out["q90"])}
