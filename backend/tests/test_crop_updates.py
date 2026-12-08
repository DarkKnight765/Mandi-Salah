from datetime import date

from app import db
from app.crop_updates import CropWatch, digest


def test_watch_compares_same_market_crop_grade_and_keeps_a_saved_crop_without_reports(tmp_path):
    con = db.connect(tmp_path / "watch.db")
    for market, district, variety, grade, day, price in [
        ("Mandi A", "Barabanki", "Desi", "FAQ", "2026-12-07", 1750),
        ("Mandi A", "Barabanki", "Desi", "FAQ", "2026-12-02", 1650),
        ("Mandi A", "Barabanki", "Desi", "Other", "2026-12-05", 3000),
        ("Mandi B", "Lucknow", "Desi", "FAQ", "2026-12-08", 2000),
        ("Mandi A", "Barabanki", "Desi", "FAQ", "2026-12-10", 2200),
    ]:
        con.execute("""INSERT INTO prices(market,district,commodity,variety,grade,date,modal_price,source,pulled_at)
                       VALUES (?,?,'Potato',?,?,?,?,'datagov','2026-12-08')""",
                    (market, district, variety, grade, day, price))
    day = date(2026, 12, 8)
    watch = CropWatch(crop="potato", district="Barabanki", market="Mandi A", feed_variety="Desi", grade="FAQ")
    info = digest(con, watch, day)
    assert info["report"]["modal_price"] == 1750 and info["market_count"] == 1
    assert info["previous"] == {"date": "2026-12-02", "price": 1650}
    empty = digest(con, CropWatch(crop="wheat", district="Barabanki"), day)
    assert empty["report"] is None and empty["market_count"] == 0 and empty["procurement"]["has_msp"]
    con.close()


def test_a_reported_slip_is_marked_so_it_never_reaches_a_price_alert(tmp_path):
    con = db.connect(tmp_path / "slip.db")
    con.executemany("INSERT INTO mandis (name, district, lat, lon, geocode_source) VALUES (?, ?, ?, ?, 'test')",
                    [(f"M{i}", "Lucknow" if i == 0 else "Agra", 26.8 + i / 10, 80.9) for i in range(6)])
    for i, price in enumerate([18000, 8000, 7900, 8100, 8200, 7800]):    # M0 reports over twice UP's median
        con.execute("""INSERT INTO prices(market,district,commodity,variety,grade,date,modal_price,source,pulled_at)
                       VALUES (?,?,'Mustard','Other','FAQ','2026-12-07',?,'datagov','2026-12-08')""",
                    (f"M{i}", "Lucknow" if i == 0 else "Agra", price))
    slip = digest(con, CropWatch(crop="mustard", district="Lucknow"), date(2026, 12, 8))["report"]
    fine = digest(con, CropWatch(crop="mustard", district="Agra"), date(2026, 12, 8))["report"]
    assert slip["modal_price"] == 18000 and slip["unusual"] and not fine["unusual"]
    con.close()
