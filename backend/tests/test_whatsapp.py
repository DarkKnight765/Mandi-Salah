"""WhatsApp channel: Meta's webhook check, signed POSTs only, a conversation in pieces, one reply per message."""
import hashlib
import hmac
import json

import pytest
from fastapi.testclient import TestClient

from app import main, whatsapp
from app.config import settings
from app.language import compose, llm
from test_decide import NEAR, TODAY, con, roads  # noqa: F401  (con and roads are fixtures)

SECRET = "test-app-secret"
PHONE = "919800000001"


@pytest.fixture
def api(con, roads, monkeypatch, tmp_path):  # noqa: F811
    monkeypatch.setattr(settings, "db_path", tmp_path / "t.db")
    monkeypatch.setattr(settings, "wa_app_secret", SECRET)
    monkeypatch.setattr(settings, "wa_verify_token", "my-verify-word")
    monkeypatch.setattr(settings, "frontend_url", "https://mandi.example/")
    monkeypatch.setattr(llm, "client", lambda: None)
    monkeypatch.setattr(main, "today_ist", lambda: TODAY)
    client = TestClient(main.app)
    client.sent = []
    monkeypatch.setattr(whatsapp, "send_text", lambda to, body: client.sent.append((to, body)))
    return client


def post(api, *msgs, secret=SECRET):
    body = json.dumps({"object": "whatsapp_business_account", "entry": [{"id": "waba", "changes": [
        {"field": "messages", "value": {"messaging_product": "whatsapp", "messages": list(msgs)}}]}]}).encode()
    sig = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return api.post("/api/whatsapp/webhook", content=body,
                    headers={"X-Hub-Signature-256": sig, "Content-Type": "application/json"})


def text(i, body):
    return {"from": PHONE, "id": f"wamid.{i}", "timestamp": "1", "type": "text", "text": {"body": body}}


def test_webhook_check_and_signatures(api):
    ok = api.get("/api/whatsapp/webhook", params={"hub.mode": "subscribe", "hub.verify_token": "my-verify-word",
                                                  "hub.challenge": "1158201444"})
    assert ok.status_code == 200 and ok.text == "1158201444"
    assert api.get("/api/whatsapp/webhook", params={"hub.mode": "subscribe", "hub.verify_token": "guess",
                                                    "hub.challenge": "1"}).status_code == 403
    assert api.post("/api/whatsapp/webhook", json={"entry": []}).status_code == 403          # unsigned
    assert post(api, text(1, "hi"), secret="someone-else").status_code == 403                # signed with another key
    assert api.sent == []


def test_a_farmer_answers_in_pieces_and_gets_the_answer_in_their_dialect(api):
    t = compose.templates()
    post(api, text(1, "hi"))
    assert api.sent[-1] == (PHONE, t["hi"]["wa_welcome"])

    post(api, text(2, "Hamre paas 40 kuntal aloo hai"))                # Awadhi; crop and quantity, no place
    assert api.sent[-1][1] == t["awadhi"]["wa_need_location"]
    post(api, text(3, "namaste"))                                       # a greeting isn't taken for a village
    assert api.sent[-1][1] == t["awadhi"]["wa_welcome"]

    post(api, {"from": PHONE, "id": "wamid.4", "type": "location",
               "location": {"latitude": NEAR["lat"], "longitude": NEAR["lon"]}})
    body = api.sent[-1][1]
    assert "मंडी मा" in body and "स्रोत" in body                       # still Awadhi, with source and date
    con = main.db.connect()
    row = con.execute("SELECT * FROM advice_log WHERE channel = 'whatsapp'").fetchone()
    assert body.endswith(f"https://mandi.example/answer/{row['id']}")
    facts = json.loads(row["recommendation_json"])["facts"]
    assert (facts["action"], facts["best_mandi"]) == ("move", "Far APMC")      # same engine as the web app

    n = len(api.sent)
    post(api, {"from": PHONE, "id": "wamid.4", "type": "location",            # Meta re-delivers: no second reply
               "location": {"latitude": NEAR["lat"], "longitude": NEAR["lon"]}})
    post(api, {"from": PHONE, "id": "wamid.5", "type": "audio", "audio": {"id": "media", "voice": True}})
    assert len(api.sent) == n + 1 and api.sent[-1][1] == t["awadhi"]["wa_voice_soon"]

    stored = " ".join(" ".join(map(str, r)) for tbl in ("wa_sessions", "advice_log")
                      for r in con.execute(f"SELECT * FROM {tbl}"))
    assert PHONE not in stored                                            # the number is never kept


def test_a_failed_delivery_is_logged_with_its_reason(api, caplog):
    status = {"id": "wamid.out", "status": "failed", "recipient_id": PHONE,
              "errors": [{"code": 131030, "title": "Recipient phone number not in allowed list"}]}
    body = json.dumps({"entry": [{"changes": [{"value": {"statuses": [status]}}]}]}).encode()
    sig = "sha256=" + hmac.new(SECRET.encode(), body, hashlib.sha256).hexdigest()
    api.post("/api/whatsapp/webhook", content=body, headers={"X-Hub-Signature-256": sig})
    assert "131030" in caplog.text and "not in allowed list" in caplog.text
    assert PHONE not in caplog.text and api.sent == []                 # no reply to a receipt, no number logged
    recent = api.get("/api/whatsapp/recent").json()
    assert "131030" in recent[-1]["event"] and PHONE not in str(recent)
