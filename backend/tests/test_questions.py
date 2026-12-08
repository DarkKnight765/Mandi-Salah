from datetime import date, timedelta

from fastapi.testclient import TestClient

from app import main, questions
from app.config import settings
from app.language.slots import Slots

TODAY = date(2026, 12, 8)


def test_weeks_and_the_last_7_days_by_crop_district_and_channel():
    got = [(TODAY, "paddy", "Sitapur", "advice", "whatsapp_voice", "bhojpuri", 3),
           (TODAY - timedelta(days=6), "paddy", "Lucknow", "msp", "web", "hi", 2),
           (TODAY - timedelta(days=2), "potato", "Sitapur", "advice", "my_mandi", "hi", 1),
           (TODAY - timedelta(days=7), "wheat", "Unnao", "advice", "ivr", "awadhi", 4),     # the week before
           (TODAY - timedelta(days=20), "onion", "Agra", "advice", "sms", "hi", 9)]
    s = questions.build(got, TODAY, 4)
    assert [w["n"] for w in s["weekly"]] == [6, 4, 9, 0]
    assert s["weekly"][0] == {"start": "2026-12-02", "end": "2026-12-08", "n": 6}
    assert s["crops"][0]["key"] == "paddy" and s["crops"][0]["n"] == 5
    assert s["districts"][0] == {"key": "Sitapur", "n": 4, "hi": "सीतापुर"}
    assert {x["key"]: x["n"] for x in s["channels"]} == {"whatsapp": 3, "web": 3}     # voice notes and My Mandi fold in
    assert {x["key"]: x["n"] for x in s["kinds"]} == {"advice": 4, "msp": 2}


def test_the_line_is_filled_by_code_and_reworded_only_when_both_checks_pass():
    s = questions.build([(TODAY, "paddy", "Sitapur", "advice", "web", "hi", 5), (TODAY, "potato", "Lucknow", "advice", "web", "hi", 2),
                         (TODAY - timedelta(days=9), "paddy", "Sitapur", "advice", "web", "hi", 3)], TODAY, 8)
    out = questions.line(s, "en")
    assert out == {"text": "In the last 7 days farmers asked 7 questions, against 3 in the 7 days before. Most were about "
                           "paddy (5). Most came from Sitapur (5).", "by": "rules"}
    tie = questions.build([(TODAY, "paddy", "Sitapur", "advice", "web", "hi", 2), (TODAY, "paddy", "Lucknow", "advice", "web", "hi", 2)],
                          TODAY, 8)
    assert questions.line(tie, "en")["text"].endswith("Most were about paddy (4).")      # districts tie: no "most"
    few = questions.build([(TODAY, "paddy", "Sitapur", "advice", "web", "hi", 1)], TODAY, 8)
    assert questions.line(few, "en")["text"] == "In the last 7 days farmers asked 1 question, against 0 in the 7 days before."
    assert questions.line(s, "hi")["text"].startswith("पिछले 7 दिनों में किसानों ने 7 सवाल पूछे")
    good = lambda raw: raw.replace("In the last", "Over the last")
    assert questions.line(s, "en", good, check=lambda a, b: True)["text"].startswith("Over the last 7 days")
    assert questions.line(s, "en", good, check=lambda a, b: False)["by"] == "rules"           # meaning check refuses
    assert questions.line(s, "en", lambda raw: raw + " About 40 more are expected.", check=lambda a, b: True)["by"] == "rules"
    empty = questions.build([], TODAY, 8)
    assert questions.line(empty, "en")["text"] == "No questions were answered in the last 7 days."


def test_counting_keeps_no_words_and_skips_rebuilt_links(monkeypatch):
    saved = []
    monkeypatch.setattr(questions, "_save", saved.append)

    class Now:  # run the background save at once
        def __init__(self, target, args, daemon): self.go = lambda: target(*args)
        def start(self): self.go()
    monkeypatch.setattr(questions.threading, "Thread", Now)
    facts = {"crop": "paddy", "options": [{"district": "Sitapur", "road_km": 12}, {"district": "Hardoi", "road_km": 40}]}
    slots = Slots(crop="paddy", quantity=40, village="Biswan", language="awadhi", parser="rules")
    monkeypatch.setattr(settings, "database_url", "")
    questions.count(slots, facts, "web", TODAY)
    assert saved == []                                                    # no database: nothing
    monkeypatch.setattr(settings, "database_url", "postgresql://test")
    questions.count(slots, facts, "whatsapp", TODAY)
    questions.count(slots, facts, "rebuilt", TODAY)
    assert saved == [(TODAY, "paddy", "Sitapur", "advice", "whatsapp", "awadhi")]   # nearest mandi's district; no words
    monkeypatch.setattr(settings, "database_url", "")
    assert TestClient(main.app).get("/api/questions/summary").json() is None
