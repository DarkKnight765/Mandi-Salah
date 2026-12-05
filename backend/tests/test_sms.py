"""SMS channel (TextBee): signed posts only, people not operator senders, and the WhatsApp conversation by SMS."""
import hashlib
import hmac
import json
import time

import pytest

from app import main, sms
from app.config import settings
from app.engine import geo
from app.language import compose
from test_decide import con, roads  # noqa: F401  (fixtures)
from test_whatsapp import api  # noqa: F401  (fixture)

SECRET = "textbee-test-secret"
PHONE = "+919800000002"


@pytest.fixture
def phone(api, monkeypatch):  # noqa: F811
    monkeypatch.setattr(settings, "textbee_webhook_secret", SECRET)
    monkeypatch.setattr(geo, "nominatim", lambda client, query, **kw: None)       # no network: districts from mandis
    api.sms = []
    monkeypatch.setattr(sms, "send_sms", lambda to, body: api.sms.append((to, body)))
    return api


def post(api, i, text, sender=PHONE, secret=SECRET, age=0):
    body = json.dumps({"event": "MESSAGE_RECEIVED", "timestamp": "2026-12-04T10:30:00Z", "data": {
        "_id": f"m{i}", "sender": sender, "message": text, "receivedAt": "2026-12-04T10:30:00Z",
        "device": {"_id": "dev", "enabled": True, "model": "test"}}}, separators=(",", ":"), ensure_ascii=False).encode()
    t = str(int(time.time()) - age)                      # TextBee's signature version 2: HMAC of "<t>.<body>"
    sig = hmac.new(secret.encode(), f"{t}.".encode() + body, hashlib.sha256).hexdigest()
    return api.post("/api/sms/webhook", content=body,
                    headers={"X-Textbee-Signature": f"t={t},v1={sig}", "Content-Type": "application/json"})


def test_only_signed_posts_from_people_get_a_reply(phone):
    assert phone.post("/api/sms/webhook", json={"event": "MESSAGE_RECEIVED"}).status_code == 403    # unsigned
    assert post(phone, 1, "hi", secret="someone-else").status_code == 403
    assert post(phone, 1, "hi", age=600).status_code == 403                                     # a replay
    assert post(phone, 2, "Recharge done", sender="VM-AIRTEL").status_code == 200                  # an operator
    assert phone.sms == []


def test_a_farmer_texts_in_pieces_and_gets_the_answer_by_sms(phone):
    t = compose.templates()["awadhi"]
    post(phone, 1, "Hamre paas 40 kuntal aloo hai")
    assert phone.sms[-1] == (PHONE, t["sms_need_location"])           # asks for a typed place, not a shared pin
    post(phone, 2, "Lucknow")
    body = phone.sms[-1][1]
    assert "मंडी मा" in body and "स्रोत" in body                       # Awadhi, with source and date
    assert t["outlook"][:12] not in body and t["outlook_unavailable"][:12] not in body   # short: the link has it
    row = main.db.connect().execute("SELECT * FROM advice_log WHERE channel = 'sms'").fetchone()
    assert json.loads(row["recommendation_json"])["facts"]["best_mandi"] == "Far APMC"
    assert body.endswith(f"/answer/{row['id']}")

    post(phone, 2, "Lucknow")                                           # TextBee re-delivers: no second SMS
    assert len(phone.sms) == 2 and phone.sent == []                    # and nothing went out on WhatsApp
