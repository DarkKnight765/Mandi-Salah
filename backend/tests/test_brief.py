"""The officials' brief: the dashboard's own figures in fixed sentences; an LLM rewording is used only when the number
guard passes and the meaning check agrees that every figure still belongs to the same fact."""
from fastapi.testclient import TestClient

from app import brief, dashboard, db, main
from app.config import settings
from app.language import llm, meaning
from test_dashboard import DAY, row


def week(tmp_path):
    con = db.connect(tmp_path / "d.db")
    con.executemany("INSERT INTO mandis (name, district, lat, lon) VALUES (?, 'Lucknow', ?, ?)", [
        ("A APMC", 26.85, 80.95), ("B APMC", 26.90, 81.00), ("C APMC", 26.80, 80.90), ("D APMC", 26.95, 81.10),
        ("Far APMC", 25.30, 83.00)])
    db.upsert_prices(con, [row("A APMC", "Paddy(Common)", 2000), row("B APMC", "Paddy(Common)", 2500),
                           row("C APMC", "Paddy(Common)", 2450), row("D APMC", "Paddy(Common)", 4900),
                           row("Far APMC", "Paddy(Common)", 2300)])
    return dashboard.build(con, DAY, days=2)     # below MSP: A (441 short) and Far (141); D is an entry slip


def test_the_brief_states_the_dashboards_own_figures_in_fixed_sentences(tmp_path):
    d = week(tmp_path)
    hi = brief.write(d, "hi")
    assert hi["by"] == "rules" and hi["parts"][0] == "below" and {"check", "focus"} <= set(hi["parts"])
    assert hi["parts"][-1] == "coverage"
    assert "₹2,441" in hi["text"] and "₹441" in hi["text"] and "लखनऊ" in hi["text"]     # the district in Devanagari
    en = brief.write(d, "en")
    assert "paddy sold below MSP (₹2,441) at 2 mandis" in en["text"] and "(Lucknow): ₹441 a quintal" in en["text"]
    # a crop without MSP buying: no MSP sentence, and no "look first" line repeating the low-price one
    none = brief.write({**d, "msp": {**d["msp"], "has_msp": False}, "below_msp": []}, "en")
    assert not {"below", "below_none", "focus"} & set(none["parts"])


def test_a_rewording_is_used_only_when_numbers_and_facts_survive(tmp_path, monkeypatch):
    d = week(tmp_path)
    monkeypatch.setattr(llm, "model_name", lambda: "test-model")
    fixed = brief.write(d, "en")["text"]
    keep = lambda raw: "Briefly: " + raw
    ok = brief.write(d, "en", keep, check=lambda a, b: True)
    assert (ok["text"], ok["by"]) == ("Briefly: " + fixed, "test-model")
    assert brief.write(d, "en", keep, check=lambda a, b: False)["text"] == fixed          # a fact moved: fixed text
    assert brief.write(d, "en", lambda raw: raw + " 99", check=lambda a, b: True)["by"] == "rules"   # its own digit
    seen = []
    brief.write(d, "en", keep, check=lambda a, b: seen.append((a, b)) or True)
    assert seen == [(fixed, "Briefly: " + fixed)]               # the check compares the texts with figures filled in


def test_the_meaning_check_says_changed_unless_the_llm_clearly_agrees(monkeypatch):
    monkeypatch.setattr(llm, "structured", lambda *a: None)               # no key, an error, a rate limit
    assert meaning.kept("a 1", "a 1") and not meaning.kept("a 1", "b 1")
    monkeypatch.setattr(llm, "structured", lambda *a: {"same": False, "problem": "16 cases moved to the slips"})
    assert not meaning.kept("x", "y") and meaning.last_problem == "16 cases moved to the slips"
    monkeypatch.setattr(llm, "structured", lambda *a: {"same": True, "problem": ""})
    assert meaning.kept("x", "y")


def test_the_brief_endpoint(tmp_path, monkeypatch):
    week(tmp_path)
    monkeypatch.setattr(settings, "db_path", tmp_path / "d.db")
    monkeypatch.setattr(llm, "client", lambda: None)
    monkeypatch.setattr(main, "today_ist", lambda: DAY)
    monkeypatch.setattr(brief, "_cache", {})
    api = TestClient(main.app)
    b = api.get("/api/dashboard/brief?crop=paddy&lang=en").json()
    assert b["by"] == "rules" and "₹441" in b["text"]
    assert api.get("/api/dashboard/brief?crop=nonsense").status_code == 404
