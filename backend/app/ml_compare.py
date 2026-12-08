"""Offline rolling comparison of price outlooks. Run with python -m app.ml_compare."""
import argparse
import json
import sqlite3
from contextlib import closing
from datetime import date, timedelta
from pathlib import Path
from time import perf_counter

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from threadpoolctl import threadpool_limits

from . import backtest, db
from .config import settings
from .engine import forecast, places, rules

START = pd.Timestamp("2022-01-03")
QUANTILES = np.array([0.1, 0.5, 0.9])
BAND_TARGET = round(float(QUANTILES[-1] - QUANTILES[0]), 2)
INTERVAL_LEVEL = 0.90
BOOTSTRAPS = 5000
MODEL = dict(max_iter=300, learning_rate=0.05, max_leaf_nodes=31, min_samples_leaf=50,
             early_stopping=False, random_state=0)
METHODS = {
    "ours": {"en": "Past price changes from the same time of year, using the app’s method.",
             "hi": "ऐप के तरीके से, पिछले वर्षों में इसी मौसम के भावों में बदलाव।"},
    "naive": {"en": "Past price changes from all seasons, with the same pooling rule.",
              "hi": "सभी मौसमों के पुराने भावों में बदलाव, मंडियों के आँकड़े मिलाने का वही नियम।"},
    "ml": {"en": "Gradient boosting estimates price ranges from recent prices and the season.",
           "hi": "ग्रेडिएंट बूस्टिंग हाल के भावों और मौसम से भावों की सीमा का अनुमान लगाती है।"},
}
FEATURES = [
    "Day-of-year sine and cosine",
    "Trailing 7-, 14- and 28-day log price changes",
    "Log price relative to the mandi's trailing 365-day median",
    "Log price relative to the same-day median across reporting mandis",
    "Days the mandi reported in the last 28 days",
]


def features(frame):
    """Day-by-mandi feature arrays. Every operation is trailing or same-day."""
    filled = frame.ffill(limit=forecast.GAP_FILL_DAYS)
    angle = 2 * np.pi * (frame.index.dayofyear.to_numpy() - 1) / 365.25
    shape = frame.shape
    return np.stack([
        np.broadcast_to(np.sin(angle)[:, None], shape),
        np.broadcast_to(np.cos(angle)[:, None], shape),
        *(np.log(filled / filled.shift(lag)).to_numpy() for lag in (7, 14, 28)),
        np.log(filled / frame.rolling(365, min_periods=1).median()).to_numpy(),
        np.log(filled.div(frame.median(axis=1), axis=0)).to_numpy(),
        frame.notna().rolling(28, min_periods=1).sum().to_numpy(),
    ], axis=-1)


def returns(frame, horizon, *, fill_origin):
    """Only count an endpoint if that mandi reports on or after it in this frame."""
    filled = frame.ffill(limit=forecast.GAP_FILL_DAYS)
    end = filled.where(frame.bfill().notna()).shift(-horizon)
    changes = np.log(end / (filled if fill_origin else frame))
    return changes.where(changes.abs() <= forecast.MAX_ABS_LOG)


def training_rows(frame, feature_values, cutoff, horizon):
    # Slice before checking for a later report. A confirmation after the cutoff
    # cannot make a gap-filled target available for this fit.
    visible = frame.loc[:cutoff]
    targets = returns(visible, horizon, fill_origin=True).to_numpy()
    days, markets = np.where(np.isfinite(targets))
    return feature_values[days, markets], targets[days, markets], visible.index[days + horizon]


def fit(frame, feature_values, cutoff, horizon):
    x, y, _ = training_rows(frame, feature_values, cutoff, horizon)
    if not len(y):
        return None
    with threadpool_limits(limits=2, user_api="openmp"):
        return [HistGradientBoostingRegressor(loss="quantile", quantile=float(q), **MODEL).fit(x, y)
                for q in QUANTILES]


def predict(models, values):
    with threadpool_limits(limits=2, user_api="openmp"):
        return np.sort(np.column_stack([model.predict(values) for model in models]), axis=1)


def baseline_quantiles(frame, origin, horizon, markets):
    visible = frame.loc[:origin]
    nonseasonal = returns(visible, horizon, fill_origin=False)
    pooled = {}

    def quantiles(method, local):
        if len(local) >= forecast.MIN_SAMPLES:
            return np.quantile(local, QUANTILES)
        if method not in pooled:
            changes = (forecast.changes(visible, origin.date(), horizon) if method == "ours"
                       else nonseasonal.to_numpy().ravel())
            valid = changes[np.isfinite(changes)]
            pooled[method] = np.quantile(valid, QUANTILES) if len(valid) >= forecast.MIN_SAMPLES else None
        return pooled[method]

    return {
        market: (
            quantiles("ours", forecast.changes(visible[market], origin.date(), horizon)),
            quantiles("naive", nonseasonal[market].dropna().to_numpy()),
        )
        for market in markets
    }


def crop_cases(frame, crop, markets, horizons, latest, retrain_months, log):
    values = features(frame)
    prices = frame.ffill(limit=forecast.GAP_FILL_DAYS)
    first = START.replace(day=1)
    cutoffs = pd.date_range(first, latest, freq=f"{retrain_months}MS")
    rows = []
    for horizon in horizons:
        stop = latest - timedelta(days=horizon + forecast.GAP_FILL_DAYS)
        outcomes = returns(frame, horizon, fill_origin=True)
        dates = pd.date_range(START, stop, freq="7D").intersection(frame.index)
        candidates = outcomes.loc[dates, markets].dropna(how="all")
        for cutoff in cutoffs:
            end = cutoff + pd.DateOffset(months=retrain_months)
            observations = candidates.loc[(candidates.index >= cutoff) & (candidates.index < end)]
            if observations.empty:
                continue
            models = fit(frame, values, cutoff, horizon)
            if models is None:
                continue
            log(f"  {crop}, {horizon} days, trained through {cutoff.date()}: {len(observations)} weeks")
            for origin, outcome in observations.iterrows():
                outcome = outcome.dropna()
                forecasts = baseline_quantiles(frame, origin, horizon, outcome.index)
                shared = [market for market, (ours, naive) in forecasts.items()
                          if ours is not None and naive is not None]
                if not shared:
                    continue
                feature_row = values[frame.index.get_loc(origin), frame.columns.get_indexer(shared)]
                for market, ml in zip(shared, predict(models, feature_row), strict=True):
                    ours, naive = forecasts[market]
                    rows.append((origin, crop, horizon, prices.at[origin, market], outcome[market],
                                 ours, naive, ml))
    return rows


def pinball(actual, predicted):
    error = actual[:, None] - predicted
    return np.maximum(QUANTILES * error, (QUANTILES - 1) * error).mean(axis=1) * 100


def score(actual, predicted):
    if not len(actual):
        return dict(n=0, coverage=None, below_p10=None, above_p90=None, pinball=None, p50_error_pct=None)
    below, above = actual < predicted[:, 0], actual > predicted[:, -1]
    return dict(n=len(actual), coverage=float((~(below | above)).mean()),
                below_p10=float(below.mean()), above_p90=float(above.mean()),
                pinball=float(pinball(actual, predicted).mean()),
                p50_error_pct=float(np.median(np.abs(np.exp(actual) - np.exp(predicted[:, 1]))) * 100))


def wait_gain(price, change, crop, horizon, costs):
    commission = costs["charges"]["commission_pct"] / 100
    if crop == "potato":
        storage = costs["cold_storage"]["potato"]
        loss = storage["weight_loss_pct_per_month"] / 100 * horizon / 30
        cost = storage["rent_rs_per_qtl_month"] * horizon / 30 + storage["in_out_handling_rs_per_qtl"]
    else:
        loss = 0
        cost = price * costs["holding"]["interest_pct_per_month"] / 100 * horizon / 30
    return (price * np.exp(change) * (1 - loss) - price) * (1 - commission) - cost


def waiting_score(cases, method, horizon, costs):
    threshold = 1 - costs["decision"]["min_hold_win_share"]
    wait = np.zeros(len(cases), dtype=bool)
    realized = np.zeros(len(cases))
    for crop, group in cases.groupby("crop"):
        prices = group["price"].to_numpy()
        predicted = np.stack(group[method])
        change = np.array([np.interp(threshold, QUANTILES, row) for row in predicted])
        wait[group.index] = wait_gain(prices, change, crop, horizon, costs) > 0
        realized[group.index] = wait_gain(prices, group["actual"].to_numpy(), crop, horizon, costs)
    gains = realized[wait]
    return dict(n=len(cases), waits=int(wait.sum()),
                mean_gain_rs_per_qtl=float(np.where(wait, realized, 0).mean()) if len(cases) else None,
                mean_gain_when_waited=float(gains.mean()) if len(gains) else None,
                share_waits_won=float((gains > 0).mean()) if len(gains) else None)


def weekly_interval(cases):
    if cases["origin"].nunique() < 2:
        return None
    actual = cases["actual"].to_numpy()
    paired = pinball(actual, np.stack(cases["ml"])) - pinball(actual, np.stack(cases["ours"]))
    weeks = cases.assign(delta=paired).groupby("origin")["delta"].agg(["sum", "size"])
    rng = np.random.default_rng(0)
    draws = rng.integers(len(weeks), size=(BOOTSTRAPS, len(weeks)))
    samples = weeks["sum"].to_numpy()[draws].sum(axis=1) / weeks["size"].to_numpy()[draws].sum(axis=1)
    tail = (1 - INTERVAL_LEVEL) / 2
    return np.quantile(samples, [tail, 1 - tail]).tolist()


def summarize(rows, horizons, costs, *, include_interval=True):
    cases = pd.DataFrame(rows, columns=["origin", "crop", "horizon", "price", "actual", *METHODS])
    scores, waiting, intervals = [], [], []
    for horizon in horizons:
        h_cases = cases[cases.horizon == horizon]
        for crop in [*backtest.CROPS, "all"]:
            selected = h_cases if crop == "all" else h_cases[h_cases.crop == crop]
            selected = selected.reset_index(drop=True)
            actual = selected["actual"].to_numpy()
            for method in METHODS:
                predicted = np.stack(selected[method]) if len(selected) else np.empty((0, len(QUANTILES)))
                scores.append(dict(method=method, horizon=horizon, crop=crop, **score(actual, predicted)))
                if horizon == costs["decision"]["hold_horizon_days"]:
                    waiting.append(dict(method=method, crop=crop, **waiting_score(selected, method, horizon, costs)))
            interval = weekly_interval(selected) if include_interval else None
            intervals.append(dict(horizon=horizon, crop=crop, interval=interval))
    headline = [s for s in scores if s["horizon"] == forecast.HORIZON and s["crop"] == "all" and s["n"]]
    best = min((s["pinball"] for s in headline), default=None)
    interval = next(i["interval"] for i in intervals if i["horizon"] == forecast.HORIZON and i["crop"] == "all")
    verdict = dict(horizon=forecast.HORIZON, lowest_pinball=[s["method"] for s in headline if s["pinball"] == best],
                   ml_beats_ours=None if interval is None else interval[1] < 0,
                   ours_beats_ml=None if interval is None else interval[0] > 0)
    return scores, waiting, intervals, verdict


def load_frame(con, crop, latest):
    frame = forecast._load(con, crop, latest, None)
    # A deployed snapshot keeps a seasonal window. Reject a copied snapshot
    # too, even if it was renamed mandi.db.
    trading_months = frame.dropna(how="all").index.to_period("M")
    if (not {2019, 2020, 2021}.issubset(set(trading_months.year))
            or not set(range(1, 13)).issubset(set(trading_months.month))):
        raise ValueError(f"{crop}: full price history from 2019 is required; the deployment snapshot is insufficient.")
    return frame


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=settings.data_dir / "mandi.db", help="full price history SQLite file")
    parser.add_argument("--out", type=Path, default=settings.data_dir / "ml_compare.json")
    parser.add_argument("--retrain-months", type=int, choices=[3, 6], default=3)
    args = parser.parse_args(argv)
    start_time = perf_counter()
    costs = rules.load("costs")
    horizon_wait = costs["decision"]["hold_horizon_days"]
    horizons = sorted({forecast.HORIZON, horizon_wait})
    try:
        with closing(sqlite3.connect(f"{args.db.resolve().as_uri()}?mode=ro", uri=True)) as con:
            con.execute("BEGIN")  # keep the same read snapshot if the collector runs during the comparison
            latest_value = con.execute("SELECT max(date) FROM prices WHERE modal_price > 0").fetchone()[0]
            if latest_value is None:
                parser.error("no prices in the training database")
            latest = date.fromisoformat(latest_value)
            markets = {name for name, district in con.execute("SELECT name, district FROM mandis") if district
                       and any(places.same_district(district, region) for region in backtest.DISTRICTS)}
            frames = {crop: load_frame(con, crop, latest) for crop in backtest.CROPS}
    except (sqlite3.Error, ValueError) as exc:
        parser.error(str(exc))
    rows = []
    for crop, frame in frames.items():
        local_markets = sorted(markets.intersection(frame.columns))
        rows.extend(crop_cases(frame, crop, local_markets, horizons, pd.Timestamp(latest),
                               args.retrain_months, lambda line: print(line, flush=True)))
    scores, waiting, intervals, verdict = summarize(rows, horizons, costs)
    if any(not s["n"] for s in scores):
        parser.error("no shared cases for at least one crop and horizon; no report written")
    report = {
        "generated_at": db.now_utc(),
        "period": [min(row[0] for row in rows).date().isoformat(), max(row[0] for row in rows).date().isoformat()],
        "crops": backtest.CROPS, "districts": backtest.DISTRICTS, "horizons": horizons,
        "methods": METHODS, "features": FEATURES,
        "retrain": {"window": "expanding", "months": args.retrain_months, "hyperparameters": MODEL},
        "run_seconds": round(perf_counter() - start_time, 1), "latest_price_date": latest.isoformat(),
        "coverage_target": BAND_TARGET, "interval_level": INTERVAL_LEVEL, "intervals": intervals,
        "hold_horizon_days": horizon_wait, "min_hold_win_share": costs["decision"]["min_hold_win_share"],
        "scores": scores, "waiting": waiting, "verdict": verdict,
        "data": "Data: CEDA Agri Market Data, Ashoka University, and data.gov.in (Agmarknet).",
        "era_split": backtest.ERA_SPLIT,
        "caveats": [
            "Shared weekly cases with both prices and all outlooks; results apply to these observed cases.",
            "CEDA reports mandi-level prices. data.gov.in includes variety and grade; like the app, this experiment uses crop-level daily medians.",
            "The waiting test uses an identical quantile rule at the same mandi and assumed costs. The live advice also has a minimum median gain.",
            "Retrospective prices are treated as available on their trading date; publication delays and revisions are not replayed.",
            "The paired bootstrap groups mandis by origin week. Adjacent weeks can still share outcomes because forecast horizons overlap.",
        ],
    }
    args.out.write_text(json.dumps(report, ensure_ascii=False, allow_nan=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {args.out} in {report['run_seconds']} seconds.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
