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
from .. import crops

HORIZON = 14
SEASON_DAYS = 21
MIN_SAMPLES = 30
GAP_FILL_DAYS = 3                  # weekends and mandi holidays
MAX_ABS_LOG = math.log(3)          # a 3x move in two weeks is a data slip, not a market move


def _frame(rows) -> pd.DataFrame:
    """Daily median price per mandi: one column per mandi, one row per calendar day (days without a price are NaN)."""
    if not rows:
        return pd.DataFrame(dtype=float)
    df = pd.DataFrame(rows, columns=["market", "date", "price"])
    wide = df.groupby(["date", "market"])["price"].median().unstack()
    wide.index = pd.to_datetime(wide.index)
    return wide.asfreq("D")


def _load(con, crop: str, on: date, market: str | None) -> pd.DataFrame:
    names = crops.commodities(crop)
    only, labels = crops.label_filter(crop)
    sql = (f"SELECT market, date, modal_price FROM prices WHERE commodity IN ({','.join('?' * len(names))}) "
           f"AND date <= ? AND modal_price > 0{only}" + (" AND market = ?" if market else ""))
    return _frame(con.execute(sql, [*names, on.isoformat(), *labels, *([market] if market else [])]).fetchall())


def changes(s: pd.Series | pd.DataFrame, on: date, horizon: int) -> np.ndarray:
    """Log price changes over `horizon` days, from same-season days whose outcome was known by `on`.
    Works on one mandi's series or on every mandi's at once (one column each)."""
    if s.empty:
        return np.array([])
    # fill weekend/holiday gaps, but never past a mandi's last price (a mandi that stopped reporting has no outcome)
    fwd = s.ffill(limit=GAP_FILL_DAYS).where(s.bfill().notna()).shift(-horizon)
    r = np.log(fwd / s)
    r = r[r.index <= pd.Timestamp(on - timedelta(days=horizon))]
    dist = np.abs(r.index.day_of_year - on.timetuple().tm_yday)
    v = r[np.minimum(dist, 365 - dist) <= SEASON_DAYS].to_numpy(dtype=float).ravel()
    v = v[~np.isnan(v)]
    return v[np.abs(v) <= MAX_ABS_LOG]


def history(con, crop, variety, market, on, horizon) -> tuple[pd.DataFrame, bool]:
    """This mandi's series if it has enough same-season cases, else every mandi's (pooled)."""
    # judged on the whole crop at the mandi: a single variety's own history is too thin for same-season odds
    own = _load(con, crop, on, market)
    if len(changes(own, on, horizon)) >= MIN_SAMPLES:
        return own, False
    return _load(con, crop, on, None), True


def outlook(con, crop: str, variety: str | None, market: str, on: date, horizon: int = HORIZON,
            hist: tuple[pd.DataFrame, bool] | None = None) -> dict | None:
    """hist: history() for the same mandi, date and horizon, when the caller already loaded it."""
    series, pooled = hist or history(con, crop, variety, market, on, horizon)
    r = changes(series, on, horizon)
    if len(r) < MIN_SAMPLES:
        return None
    q10, q50, q90 = np.quantile(r, [0.1, 0.5, 0.9])
    return {"horizon": horizon, "n": int(len(r)), "pooled": pooled, "q10": float(q10), "q50": float(q50),
            "q90": float(q90), "returns": r}


def path(con, crop: str, variety: str | None, market: str, on: date, days: int = HORIZON,
         hist: tuple[pd.DataFrame, bool] | None = None) -> list[dict] | None:
    """The same method for each day 1..days ahead: the outlook calendar's cells."""
    series, _ = hist or history(con, crop, variety, market, on, days)
    out = []
    for h in range(1, days + 1):
        r = changes(series, on, h)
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
