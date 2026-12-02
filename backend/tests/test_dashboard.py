from datetime import date

from app import dashboard, db

DAY = date(2026, 12, 1)   # paddy buying is open in Lucknow (1 Nov 2026 - 28 Feb 2027); wheat buying is closed


def row(market, commodity, modal, d=DAY, district="Lucknow"):
    return {"date": d.isoformat(), "state": "Uttar Pradesh", "district": district, "market": market, "market_id": None,
            "commodity": commodity, "variety": "Other", "grade": "FAQ", "min_price": None, "max_price": None,
            "modal_price": modal, "source": "datagov", "pulled_at": "t"}


def test_below_msp_only_while_buying_is_open_slips_judged_by_neighbours_and_missed_days_marked(tmp_path):
    con = db.connect(tmp_path / "d.db")
    con.executemany("INSERT INTO mandis (name, district, lat, lon) VALUES (?, 'Lucknow', ?, ?)", [
        ("A APMC", 26.85, 80.95), ("B APMC", 26.90, 81.00), ("C APMC", 26.80, 80.90), ("D APMC", 26.95, 81.10),
        ("Far APMC", 25.30, 83.00)])                                  # ~260 km away: not a neighbour
    db.upsert_prices(con, [
        row("A APMC", "Paddy(Common)", 2000),     # 441 below the 2,441 MSP while buying is open
        row("B APMC", "Paddy(Common)", 2500),
        row("C APMC", "Paddy(Common)", 2450),
        row("D APMC", "Paddy(Common)", 4900),     # twice its neighbours: likely an entry slip
        row("Far APMC", "Paddy(Common)", 2300),
        row("A APMC", "Wheat", 2400),             # below the 2,610 MSP, but wheat buying is closed: not counted
    ])
    d = dashboard.build(con, DAY, days=2)

    assert [(b["market"], b["gap"]) for b in d["below_msp"]] == [("A APMC", 441), ("Far APMC", 141)]
    assert d["msp_summary"] == {"paddy": {"sales": 5, "below": 2, "mandis_below": 2, "median_gap": 291}}
    assert [(u["market"], u["ratio"]) for u in d["unusual"]] == [("D APMC", 2.0)]   # 4,900 / median(2,000, 2,500, 2,450) = 2,450
    assert [(r["date"], r["collected"], r["mandis"]) for r in d["reporting"]] == [
        ("2026-11-30", False, 0), ("2026-12-01", True, 5)]
