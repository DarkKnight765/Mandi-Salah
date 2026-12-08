import json
from math import exp, log

import numpy as np
import pandas as pd
import pytest

pytest.importorskip("sklearn")    # offline-only dependency (requirements-offline.txt)

from app import db, ml_compare  # noqa: E402
from app.engine import forecast, rules


def seasonal_frame(end="2022-04-10"):
    days = pd.date_range("2019-01-01", end)
    change = np.where(days.month == 11, days.day * 0.025, 0)
    price = 1000 * np.exp(change)
    return pd.DataFrame({"Lucknow": price, "Barabanki": price * 1.1}, index=days)


def test_all_forecasts_and_training_are_unchanged_by_future_prices():
    origin = pd.Timestamp("2022-01-03")
    cutoff = pd.Timestamp("2022-01-01")
    frame = seasonal_frame()
    frame.loc["2021-12-30":"2022-01-03", "Barabanki"] = np.nan
    revised = frame.copy()
    revised.loc[revised.index > origin] *= 10

    values, updated = ml_compare.features(frame), ml_compare.features(revised)
    origin_loc = frame.index.get_loc(origin)
    np.testing.assert_array_equal(values[:origin_loc + 1], updated[:origin_loc + 1])
    a = ml_compare.baseline_quantiles(frame, origin, 14, ["Lucknow"])
    b = ml_compare.baseline_quantiles(revised, origin, 14, ["Lucknow"])
    np.testing.assert_array_equal(a["Lucknow"], b["Lucknow"])

    x, y, target_days = ml_compare.training_rows(frame, values, cutoff, 14)
    other_x, other_y, other_days = ml_compare.training_rows(revised, updated, cutoff, 14)
    assert target_days.max() == cutoff
    assert (target_days <= cutoff).all()
    assert len(target_days[target_days == cutoff]) == 1  # Barabanki's gap was not yet confirmed
    np.testing.assert_array_equal(target_days, other_days)
    np.testing.assert_array_equal(y, other_y)
    np.testing.assert_array_equal(x, other_x)
    fitted = ml_compare.fit(frame, values, cutoff, 14)
    refitted = ml_compare.fit(revised, updated, cutoff, 14)
    a = ml_compare.predict(fitted, values[origin_loc, :1])
    b = ml_compare.predict(refitted, updated[origin_loc, :1])
    np.testing.assert_array_equal(a, b)
    assert np.all(np.diff(a) >= 0)


def test_app_baseline_matches_outlook_when_pooling():
    frame = seasonal_frame().iloc[:, :1]
    frame["Sparse"] = np.nan
    frame.loc["2022-02-01", "Sparse"] = 1200
    origin = pd.Timestamp("2022-04-02")
    ours, _ = ml_compare.baseline_quantiles(frame, origin, 14, ["Sparse"])["Sparse"]
    app = forecast.outlook(None, "potato", None, "Sparse", origin.date(), hist=(frame.loc[:origin], True))
    np.testing.assert_array_equal(ours, [app["q10"], app["q50"], app["q90"]])


def test_scores_and_waiting_math():
    actual = np.array([-0.2, 0, 0.1, 0.2])
    predicted = np.tile([-0.1, 0, 0.1], (4, 1))
    # Loss totals across the three quantiles, case by case, are .22, .02, .07 and .22.
    score = ml_compare.score(actual, predicted)
    assert score == pytest.approx(dict(n=4, coverage=.5, below_p10=.25, above_p90=.25,
                                       pinball=(.22 + .02 + .07 + .22) / 12 * 100,
                                       p50_error_pct=(exp(.1) - exp(-.2)) / 2 * 100))
    costs = {
        "decision": {"min_hold_win_share": 0.9},
        "charges": {"commission_pct": 10},
        "holding": {"interest_pct_per_month": 2},
        "cold_storage": {"potato": {"weight_loss_pct_per_month": 10, "rent_rs_per_qtl_month": 10,
                                     "in_out_handling_rs_per_qtl": 5}},
    }
    cases = pd.DataFrame([
        ("paddy", 100, log(1.10), np.log([1.05, 1.10, 1.20])),  # wait gains 7
        ("paddy", 100, log(1.10), np.log([1.01, 1.10, 1.20])),  # sell now
        ("potato", 100, log(1.20), np.log([1.40, 1.45, 1.50])),  # wait loses 7.8
    ], columns=["crop", "price", "actual", "ml"])
    assert ml_compare.waiting_score(cases, "ml", 30, costs) == pytest.approx(
        dict(n=3, waits=2, mean_gain_rs_per_qtl=(7 - 7.8) / 3,
             mean_gain_when_waited=(7 - 7.8) / 2, share_waits_won=.5))


def test_seasonal_history_beats_all_seasons_on_november_rise():
    frame = seasonal_frame("2023-11-30")
    origin = pd.Timestamp("2023-11-06")
    outcome = ml_compare.returns(frame, 14, fill_origin=True).loc[origin, ["Lucknow"]].to_numpy()
    ours, naive = ml_compare.baseline_quantiles(frame, origin, 14, ["Lucknow"])["Lucknow"]
    assert ml_compare.pinball(outcome, ours[None, :])[0] < ml_compare.pinball(outcome, naive[None, :])[0]


def test_verdict_names_the_lowest_loss_and_checks_paired_interval():
    good, poor = np.array([-.1, 0, .1]), np.array([.2, .3, .4])
    rows = [(date, crop, h, 1000, 0, poor, poor, good) for date in pd.date_range("2022-01-03", periods=3, freq="7D")
            for h in (14, 30) for crop in ("potato", "paddy")]
    costs = rules.load("costs")
    scores, waiting, intervals, verdict = ml_compare.summarize(rows, (14, 30), costs)
    assert len(scores) == 18 and len(waiting) == 9
    assert all(n["interval"][1] < 0 for n in intervals)
    assert verdict == dict(horizon=14, lowest_pinball=["ml"], ml_beats_ours=True, ours_beats_ml=False)


def test_cli_writes_a_complete_aggregate_report(tmp_path):
    path, out = tmp_path / "full.db", tmp_path / "ml_compare.json"
    frame = seasonal_frame()
    with db.connect(path) as con:
        con.executemany("INSERT INTO mandis (name, district) VALUES (?, ?)",
                        [("Lucknow", "Lucknow"), ("Barabanki", "Bara Banki")])
        con.executemany(
            "INSERT INTO prices (date, market, commodity, modal_price, source, pulled_at) VALUES (?, ?, ?, ?, ?, ?)",
            [(day.date().isoformat(), market, crop, price, "ceda", "fixture")
             for day, row in frame.iterrows() for market, price in row.items() for crop in ("Potato", "Paddy")],
        )
    assert ml_compare.main(["--db", str(path), "--out", str(out)]) == 0
    report = json.loads(out.read_text(encoding="utf-8"))
    assert out.stat().st_size < 100_000
    assert {(s["method"], s["horizon"], s["crop"]) for s in report["scores"]} == {
        (method, horizon, crop) for method in ("ours", "naive", "ml") for horizon in (14, 30)
        for crop in ("potato", "paddy", "all")
    }
    headline = [s for s in report["scores"] if s["horizon"] == 14 and s["crop"] == "all"]
    best = min(s["pinball"] for s in headline)
    assert report["verdict"]["lowest_pinball"] == [s["method"] for s in headline if s["pinball"] == best]
    assert len({s["n"] for s in headline}) == 1
