from fastapi.testclient import TestClient

from app import db, main, notice
from app.config import settings
from app.language import llm
from test_dashboard import DAY, row


def data(tmp_path):
    con = db.connect(tmp_path / "n.db")
    con.executemany("INSERT INTO mandis (name, district, lat, lon) VALUES (?, 'Lucknow', ?, ?)", [
        ("A APMC", 26.85, 80.95), ("B APMC", 26.90, 81.00), ("C APMC", 26.80, 80.90), ("D APMC", 26.95, 81.10)])
    db.upsert_prices(con, [row("A APMC", "Paddy(Common)", 2000), row("B APMC", "Paddy(Common)", 2500),
                           row("A APMC", "Potato", 700), row("B APMC", "Potato", 1000), row("C APMC", "Potato", 1050),
                           row("D APMC", "Potato", 980)])
    return con


def test_the_letter_states_the_dashboards_own_row_and_names_the_nearest_centre(tmp_path):
    con = data(tmp_path)
    r = notice.find(con, DAY, "paddy", "below", "A APMC", DAY, "Other")
    n = notice.write(con, r, "paddy", "below", DAY, "en")
    assert n["by"] == "rules"
    for bit in ("The District Agriculture Officer,\nLucknow", "Subject: Paddy sold below MSP at A mandi on 1 Dec 2026",
                "₹2,000 a quintal: ₹441 (18.1%) below the MSP of ₹2,441", "open until 28 Feb 2027",
                "purchase centre nearest the mandi is", "(Name, designation)"):
        assert bit in n["text"]
    hi = notice.write(con, notice.find(con, DAY, "potato", "low", "A APMC", DAY, "Other"), "potato", "low", DAY, "hi")
    assert "ज़िला कृषि अधिकारी,\nलखनऊ" in hi["text"] and "₹1,000 से ₹300 (30.0 प्रतिशत) कम" in hi["text"]
    assert notice.find(con, DAY, "paddy", "below", "B APMC", DAY, "Other") is None      # 2,500: not below MSP


def test_only_the_body_is_reworded_and_only_when_both_checks_pass(tmp_path):
    con = data(tmp_path)
    r = notice.find(con, DAY, "potato", "low", "A APMC", DAY, "Other")
    body = lambda raw: raw.replace("Please check", "Kindly verify")
    assert notice.write(con, r, "potato", "low", DAY, "en", body, lambda a, b: True)["text"].count("Kindly verify") == 1
    assert notice.write(con, r, "potato", "low", DAY, "en", body, lambda a, b: False)["by"] == "rules"
    digits = lambda raw: raw.replace("{peers} mandis", "5 mandis")          # a number of its own: refused unchecked
    assert notice.write(con, r, "potato", "low", DAY, "en", digits, lambda a, b: True)["by"] == "rules"
    head = notice.write(con, r, "potato", "low", DAY, "en", lambda raw: "Sir. " + raw, lambda a, b: True)["text"]
    assert head.startswith("To\nThe District Agriculture Officer,")              # address and subject never reworded


def test_the_notice_endpoint(tmp_path, monkeypatch):
    data(tmp_path)
    monkeypatch.setattr(settings, "db_path", tmp_path / "n.db")
    monkeypatch.setattr(llm, "client", lambda: None)
    monkeypatch.setattr(main, "today_ist", lambda: DAY)
    api = TestClient(main.app)
    q = "/api/dashboard/notice?crop=paddy&kind=below&market=A%20APMC&day=2026-12-01&variety=Other"
    assert "₹441" in api.get(q + "&lang=en").json()["text"]
    assert api.get(q.replace("A%20APMC", "B%20APMC")).status_code == 404
    assert api.get(q.replace("2026-12-01", "2026-10-01")).status_code == 404               # older than 31 days
