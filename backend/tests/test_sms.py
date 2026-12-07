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
    # TextBee's real payload, flat (webhook.service.ts deliverNotification)
    body = json.dumps({"smsId": f"m{i}", "message": text, "deviceId": "dev", "webhookSubscriptionId": "sub",
                       "webhookEvent": "MESSAGE_RECEIVED", "idempotencyKey": f"k{i}", "sender": sender,
                       "receivedAt": "2026-12-04T10:30:00.000Z", "simUsed": {"slot": 1}},
                      separators=(",", ":"), ensure_ascii=False).encode()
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
    assert body.endswith(f"/answer/{row['id']}?q={json.loads(row['recommendation_json'])['q']}")

    post(phone, 2, "Lucknow")                                           # TextBee re-delivers: no second SMS
    assert len(phone.sms) == 2 and phone.sent == []                    # and nothing went out on WhatsApp


def test_the_gateway_never_answers_its_own_reply(phone, monkeypatch):
    monkeypatch.setattr(sms, "_sent", {})
    sms._sent[sms._norm("एह हफ्ता लखनऊ मंडी में बेच दीं।\nस्रोत: Agmarknet, 05-12-2026")] = time.time()
    post(phone, 1, "एह हफ्ता लखनऊ मंडी में बेच दीं। स्रोत: Agmarknet, 05-12-2026")   # the copy, back at the gateway
    post(phone, 2, "एह हफ्ता लखनऊ मंडी में बेच दीं।")                              # or one part of it
    assert phone.sms == []
    post(phone, 3, "Hamre paas 40 kuntal aloo hai")                                 # a farmer's text still gets a reply
    assert len(phone.sms) == 1
