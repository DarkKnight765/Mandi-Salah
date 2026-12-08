from fastapi.testclient import TestClient

from app import dash_ask, db, main
from app.config import settings
from app.language import llm
from test_dashboard import DAY, row


def data(tmp_path):
    con = db.connect(tmp_path / "q.db")
    con.executemany("INSERT INTO mandis (name, district, lat, lon) VALUES (?, ?, ?, ?)", [
        ("A APMC", "Lucknow", 26.85, 80.95), ("B APMC", "Lucknow", 26.90, 81.00), ("S APMC", "Sitapur", 27.57, 80.68)])
    db.upsert_prices(con, [row("A APMC", "Paddy(Common)", 2000), row("B APMC", "Paddy(Common)", 2500),
                           row("S APMC", "Paddy(Common)", 2100, district="Sitapur"), row("A APMC", "Wheat", 2400)])
    return con


def test_without_the_llm_keywords_pick_the_list_and_the_dictionaries_pick_crop_district_and_days(tmp_path, monkeypatch):
    monkeypatch.setattr(llm, "client", lambda: None)
    con = data(tmp_path)
    a = dash_ask.answer(con, DAY, "lucknow me pichhle 3 din MSP se neeche dhan kahan bika")
    assert a["understood"] == {"kind": "below_msp", "crop": "paddy", "district": "Lucknow", "days": 3, "by": "rules"}
    assert [(r["market"], r["gap"]) for r in a["rows"]] == [("A APMC", 441)]          # Sitapur's 2,100 left out
    p = dash_ask.answer(con, DAY, "सीतापुर में धान का भाव")
    assert (p["understood"]["kind"], [r["market"] for r in p["rows"]]) == ("prices", ["S APMC"])
    assert dash_ask.answer(con, DAY, "barish kab hogi") == {
        "understood": {"kind": None, "crop": "paddy", "district": None, "days": 7, "by": "rules"}, "rows": [], "total": 0}


def test_the_llm_picks_only_the_list_and_period_and_a_crop_the_words_name_wins(tmp_path, monkeypatch):
    con = data(tmp_path)
    monkeypatch.setattr(llm, "structured", lambda system, user, schema: {"kind": "check", "crop": "wheat", "days": 90})
    q = dash_ask.understand("dhan ke galat bhav")
    assert (q["kind"], q["crop"], q["days"], q["by"]) == ("check", "paddy", 31, llm.model_name())
    monkeypatch.setattr(llm, "structured", lambda system, user, schema: {"kind": "reporting", "crop": "none", "days": 1})
    r = dash_ask.answer(con, DAY, "aaj kitni mandiyon ne report bheji")
    assert r["understood"]["crop"] is None and r["rows"] == [{"date": "2026-12-01", "collected": True, "mandis": 3}]
    monkeypatch.setattr(llm, "structured", lambda system, user, schema: {"kind": "none", "crop": "none", "days": None})
    assert dash_ask.answer(con, DAY, "MSP kya hai")["understood"]["kind"] is None    # the model's none stands


def test_the_dashboard_ask_endpoint(tmp_path, monkeypatch):
    data(tmp_path)
    monkeypatch.setattr(settings, "db_path", tmp_path / "q.db")
    monkeypatch.setattr(llm, "client", lambda: None)
    monkeypatch.setattr(main, "today_ist", lambda: DAY)
    api = TestClient(main.app)
    a = api.post("/api/dashboard/ask", json={"text": "lucknow mein msp se kam dhan"}).json()
    assert a["total"] == 1 and a["names_hi"] == {"A APMC": "A"} and a["msp"]["msp"] == 2441
    assert api.post("/api/dashboard/ask", json={"text": "x"}).status_code == 422
