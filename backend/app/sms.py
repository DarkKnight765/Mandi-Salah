"""SMS channel (TextBee: a spare Android phone with an Indian SIM is the gateway, so no DLT registration).

A farmer texts the phone; TextBee posts the SMS to our webhook; the WhatsApp channel's conversation code builds the
reply (same memory, same advice, logged with channel "sms"), and the phone sends it back. The number is never stored.
"""
import hashlib
import hmac
import re
import time

from .collectors.http import make_client, redact, request_with_retry
from .config import settings
from .whatsapp import note

API = "https://api.textbee.dev/api/v1"
PHONE = re.compile(r"\+?\d{10,15}")   # a person's number; never answer operator or bank senders like "VM-AIRTEL"


def signature_ok(raw: bytes, header: str | None, secret: str, now: float | None = None) -> bool:
    """X-Textbee-Signature: "t=<unix time>,v1=<hex HMAC-SHA256(secret, '<t>.' + body)>" (signature version 2, read
    from TextBee's webhook.service.ts; the body is sent exactly as signed). Older than 5 minutes = a replay."""
    if not (secret and header):
        return False
    parts = dict(p.split("=", 1) for p in header.split(",") if "=" in p)
    t, got = parts.get("t", ""), parts.get("v1", "")
    if not t.isdigit() or abs((now or time.time()) - int(t)) > 300:
        return False
    expected = hmac.new(secret.encode(), f"{t}.".encode() + raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), got.encode())


def message(payload: dict) -> dict | None:
    """A received SMS in the WhatsApp message shape, so both channels share one conversation code."""
    d = payload.get("data") or {}
    if payload.get("event") != "MESSAGE_RECEIVED" or not d.get("message") or not d.get("_id"):
        return None
    sender = (d.get("sender") or "").replace(" ", "")
    if not PHONE.fullmatch(sender):
        note("ignored an SMS from a non-phone sender", channel="sms")
        return None
    return {"from": sender, "id": f"sms:{d['_id']}", "type": "text", "text": {"body": d["message"]}}


def send_sms(to: str, body: str) -> None:
    """POST /gateway/devices/{id}/send-sms; the phone splits a long reply into parts itself."""
    if not (settings.textbee_api_key and settings.textbee_device_id):
        note("reply not sent: TEXTBEE_API_KEY or TEXTBEE_DEVICE_ID not set", True, "sms")
        return
    with make_client(20) as c:
        r = request_with_retry(c, "POST", f"{API}/gateway/devices/{settings.textbee_device_id}/send-sms",
                               max_retries=2, headers={"x-api-key": settings.textbee_api_key},
                               json={"recipients": [to], "message": body})
    if r.status_code >= 400:
        note(f"send failed: HTTP {r.status_code} {redact(r.text[:300])}", True, "sms")
    else:
        note("reply handed to the phone", channel="sms")
