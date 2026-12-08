from datetime import date

from fastapi.testclient import TestClient

from app import db, main, slip
from app.config import settings
from test_dashboard import DAY, row

SLIP = {"weight_qtl": 40, "rate_rs_per_qtl": 2100, "gross_rs": 84000, "commission_rs": 2100, "labour_rs": 400,
        "weighing_rs": 120, "net_rs": 80380,      # 84,000 - 2,620 = 81,380: the slip pays 1,000 short
        "crop_text": "धान (सामान्य)", "mandi_text": "कृषि उत्पादन मंडी समिति, बाराबंकी", "date_text": "01/12/2026"}


def mandis(tmp_path):
    con = db.connect(tmp_path / "s.db")
    con.executemany("INSERT INTO mandis (name, district, lat, lon) VALUES (?, ?, ?, ?)", [
        ("Barabanki APMC", "Barabanki", 26.93, 81.19), ("Lucknow APMC", "Lucknow", 26.85, 80.95)])
    db.upsert_prices(con, [row("Barabanki APMC", "Paddy(Common)", 2100, district="Barabanki"),
                           row("Barabanki APMC", "Paddy(Common)", 2300, d=date(2026, 11, 30), district="Barabanki")])
    return con


def test_clean_keeps_only_our_fields_as_positive_numbers_and_short_texts():
    f = slip.clean({"weight_qtl": "40", "rate_rs_per_qtl": 2100, "gross_rs": -5, "net_rs": True, "labour_rs": 0,
                    "crop_text": "  धान  ", "mandi_text": "x" * 200, "date_text": "   ", "name": "Ram 98xxxxxx"})
    assert set(f) == set(slip.FIELDS)
    assert (f["weight_qtl"], f["rate_rs_per_qtl"], f["gross_rs"], f["net_rs"], f["labour_rs"]) == (
        None, 2100.0, None, None, None)
    assert (f["crop_text"], len(f["mandi_text"]), f["date_text"]) == ("धान", 80, None)


def test_every_sum_and_rate_is_checked_by_code(tmp_path):
    got = {c["key"]: c for c in slip.check(mandis(tmp_path), slip.clean(SLIP))}
    assert (got["gross"]["ok"], got["gross"]["calc"]) == (True, 84000)
    assert (got["net"]["ok"], got["net"]["calc"], got["net"]["diff"], got["net"]["deductions"]) == (
        False, 81380, -1000, 2620)
    assert (got["commission"]["ok"], got["commission"]["pct"]) == (True, 2.5)       # usual 2% + 0.5 leeway
    assert (got["labour"]["ok"], got["labour"]["per_qtl"]) == (True, 10.0)          # usual 8 x 1.25
    assert (got["weighing"]["ok"], got["weighing"]["per_qtl"]) == (False, 3.0)      # usual 2 x 1.25 = 2.5
    m = got["market"]                                                               # the sale day's own report
    assert (m["ok"], m["mandi"], m["date"], m["price"], m["gap"]) == (True, "Barabanki APMC", "2026-12-01", 2100, 0)
    assert (got["msp"]["ok"], got["msp"]["msp"], got["msp"]["helpline"]) == (False, 2441, "1800-1800-150")


def test_without_weight_and_rate_nothing_is_worked_out_and_unknown_mandis_skip_the_market_check(tmp_path):
    con = mandis(tmp_path)
    assert slip.check(con, slip.clean({"gross_rs": 84000})) == [{"key": "missing", "ok": None}]
    keys = [c["key"] for c in slip.check(con, slip.clean({**SLIP, "mandi_text": "Some Other Mandi"}))]
    assert "market" not in keys and "msp" not in keys and "net" in keys


def test_the_mandi_and_date_are_read_off_the_slips_own_words(tmp_path):
    con = mandis(tmp_path)
    assert slip.find_mandi(con, "Krishi Utpadan Mandi Samiti, BARABANKI")["name"] == "Barabanki APMC"
    assert slip.find_mandi(con, "मंडी समिति लखनऊ")["district"] == "Lucknow"
    assert slip.find_mandi(con, "") is None
    assert slip.sale_date("दिनांक 5.12.26") == date(2026, 12, 5)
    assert slip.sale_date("31/02/2026") is None and slip.sale_date(None) is None


def test_the_slip_endpoint(tmp_path, monkeypatch):
    mandis(tmp_path)
    monkeypatch.setattr(settings, "db_path", tmp_path / "s.db")
    api = TestClient(main.app)
    assert api.post("/api/slip", json={"image": "data:image/gif;base64,R0lG"}).status_code == 422
    assert api.post("/api/slip", json={}).status_code == 422
    monkeypatch.setattr(slip, "read", lambda image, mime: None)
    assert api.post("/api/slip", json={"image": "data:image/png;base64,iVBORw0KGgo="}).status_code == 503
    monkeypatch.setattr(slip, "read", lambda image, mime: slip.clean(SLIP) if image.startswith(b"\x89PNG") else None)
    r = api.post("/api/slip", json={"image": "data:image/png;base64,iVBORw0KGgo="}).json()
    assert r["read_by"] == settings.vision_model and r["fields"]["net_rs"] == 80380
    typed = api.post("/api/slip", json={"fields": {**SLIP, "net_rs": 81380}}).json()
    assert typed["read_by"] is None and {c["key"]: c["ok"] for c in typed["checks"]}["net"] is True
    assert r["complaint"] == {"problem": "mandi_fee", "place": "mandi", "district": "Barabanki", "because": ["weighing", "net"]}
    assert r["sale"] == {"crop": "paddy", "mandi": "Barabanki APMC", "date": "2026-12-01", "qty": 40.0, "rate": 2100.0,
                         "paid": 80380.0}
    assert api.post("/api/slip", json={"fields": {"gross_rs": 84000}}).json()["sale"] is None


def test_only_a_check_that_went_against_the_farmer_supports_a_complaint(tmp_path):
    con = mandis(tmp_path)
    pick = lambda f: slip.complaint(con, f, slip.check(con, f))
    fair = slip.clean({**SLIP, "weighing_rs": 80, "net_rs": 81420})      # sums right; below MSP is not a complaint
    assert pick(fair) is None
    over = slip.clean({**SLIP, "weighing_rs": 80, "net_rs": 82420})      # the slip pays more than the sums: no
    assert pick(over) is None
    short = slip.clean({**SLIP, "weighing_rs": 80, "commission_rs": 1660, "gross_rs": 83000, "net_rs": 80860,
                        "mandi_text": "Some Mandi"})                                     # total 1,000 under 40 x 2,100
    assert pick(short) == {"problem": "other", "place": "mandi", "district": None, "because": ["gross"]}


def test_a_shared_slip_keeps_only_rates_and_failed_checks_and_the_dashboard_ranks_mandis(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "db_path", tmp_path / "s.db")
    mandis(tmp_path).close()
    saved = []
    monkeypatch.setattr(slip, "share", lambda r, today: saved.append(r) or True)
    c = TestClient(main.app)
    r = c.post("/api/slip/share", json={"fields": {**SLIP, "farmer": "Ram 98xxxxxx"}}).json()
    assert r["shared"] is True
    kept = saved[0]
    assert kept == {"mandi": "Barabanki APMC", "district": "Barabanki", "crop": "paddy", "sale_day": "2026-12-01",
                    "commission_pct": 2.5, "labour_per_qtl": 10.0, "weighing_per_qtl": 3.0, "rate_gap_rs": 0,
                    "flags": ["net", "weighing", "msp"]}   # 2,100 is under MSP while buying is open
    # no amount, weight or words leave the slip: only rates and check names
    assert not {"weight_qtl", "net_rs", "gross_rs", "mandi_text", "farmer"} & set(kept)
    assert c.post("/api/slip/share", json={"fields": {**SLIP, "mandi_text": "kahin aur"}}).status_code == 422
    # paid more than the sums give (a fee the buyer paid): the check fails, but nothing went against the farmer
    saved.clear()
    c.post("/api/slip/share", json={"fields": {**SLIP, "net_rs": 82380}})
    assert "net" not in saved[0]["flags"] and "weighing" in saved[0]["flags"]
    # the database is set up but the save fails: say so, don't claim the count is off
    monkeypatch.setattr(settings, "database_url", "postgresql://test")
    monkeypatch.setattr(slip, "share", lambda r, today: False)
    assert c.post("/api/slip/share", json={"fields": SLIP}).status_code == 503
    monkeypatch.setattr(settings, "database_url", "")
    assert c.post("/api/slip/share", json={}).status_code == 422

    usual = {"commission_pct": 2.0, "hammali_rs_per_qtl": 8, "weighing_rs_per_qtl": 2, "assumption": True, "source": "x"}
    got = [("Lucknow APMC", "Lucknow", "potato", 2.0, 8.0, None, None, []),
           ("Barabanki APMC", "Barabanki", "paddy", 2.5, 10.0, 3.0, 0, ["net", "weighing"]),
           ("Barabanki APMC", "Barabanki", "paddy", 3.5, None, None, 300, ["commission", "market"])]
    s = slip.charges(got, usual)
    assert s["total"] == 3
    assert s["overall"]["commission_pct"] == {"median": 2.5, "n": 3, "usual": 2.0}
    assert s["overall"]["weighing_per_qtl"] == {"median": 3.0, "n": 1, "usual": 2}
    top = s["mandis"][0]
    assert (top["mandi"], top["n"], top["charged_more"], top["below_report"], top["commission_pct"]) == (
        "Barabanki APMC", 2, 2, 1, 3.0)
    assert top["flags"] == {"commission": 1, "net": 1, "weighing": 1, "market": 1}
    assert (s["mandis"][1]["mandi"], s["mandis"][1]["charged_more"]) == ("Lucknow APMC", 0)
    monkeypatch.setattr(settings, "database_url", "")
    assert c.get("/api/charges/summary").json() is None
