"""Telegram channel: the WhatsApp conversation, on a Telegram bot. Anyone can message it (no allowed list, no 24 h
window, no business verification), so judges can try it on their own phones.

Setup: create a bot with @BotFather, put its token in TELEGRAM_BOT_TOKEN on Render. On start the service points the
bot's webhook at itself. The chat id is used only to send the reply; sessions are keyed by an HMAC of it, as on WhatsApp.
"""
import hashlib
import hmac

import httpx

from .collectors.http import make_client, redact, request_with_retry
from .config import settings
from .whatsapp import note

API = "https://api.telegram.org"
PATH = "/api/telegram/webhook"


def secret() -> str:
    """The webhook secret Telegram echoes in X-Telegram-Bot-Api-Secret-Token, derived from the token: one key to set."""
    return hashlib.sha256(f"mandi-salah-webhook:{settings.telegram_bot_token}".encode()).hexdigest()


def secret_ok(header: str | None) -> bool:
    return bool(settings.telegram_bot_token and header) and hmac.compare_digest(secret().encode(), header.encode())


def message(update: dict) -> dict | None:
    """A private-chat message in the WhatsApp message shape, so all channels share one conversation code."""
    m = update.get("message") or {}
    chat = m.get("chat") or {}
    if chat.get("type") != "private" or "update_id" not in update:
        return None                                    # groups and channels: not a farmer asking
    out = {"from": f"tg:{chat['id']}", "id": f"tg:{update['update_id']}"}
    if "location" in m:
        return {**out, "type": "location", "location": m["location"]}
    if voice := m.get("voice") or m.get("audio"):
        return {**out, "type": "audio", "audio": {"id": voice["file_id"]}}
    if text := m.get("text"):
        return {**out, "type": "text", "text": {"body": "hi" if text.startswith("/start") else text}}
    return None


def fetch_voice(file_id: str) -> bytes | None:
    """A voice note's audio: getFile gives its path, then the file comes from the bot's file URL (the URL holds the
    token, so it is never logged; httpx's own request logging is off in main.py)."""
    if not settings.telegram_bot_token:
        return None
    bot = f"{API}/bot{settings.telegram_bot_token}"
    try:
        with make_client(20) as c:
            r = request_with_retry(c, "GET", f"{bot}/getFile", max_retries=1, params={"file_id": file_id})
            if r.status_code < 400:
                path = r.json()["result"]["file_path"]
                r = request_with_retry(c, "GET", f"{API}/file/bot{settings.telegram_bot_token}/{path}", max_retries=1)
    except (httpx.HTTPError, KeyError, ValueError) as e:
        note(f"voice note not fetched: {type(e).__name__}", True, "telegram")
        return None
    if r.status_code >= 400:
        note(f"voice note not fetched: HTTP {r.status_code}", True, "telegram")
        return None
    return r.content


def send_text(to: str, body: str) -> None:
    _call("sendMessage", {"chat_id": int(to.removeprefix("tg:")), "text": body}, "reply")


def send_voice(to: str, audio: bytes, ogg: bool = False) -> None:
    """The spoken answer as a voice message (sendVoice takes OGG/Opus, shown with a waveform, or MP3)."""
    if not settings.telegram_bot_token:
        return
    file = ("answer.ogg", audio, "audio/ogg") if ogg else ("answer.mp3", audio, "audio/mpeg")
    with make_client(30) as c:
        r = request_with_retry(c, "POST", f"{API}/bot{settings.telegram_bot_token}/sendVoice", max_retries=1,
                               data={"chat_id": int(to.removeprefix("tg:"))}, files={"voice": file})
    note("voice note sent" if r.status_code < 400 else f"voice note failed: HTTP {r.status_code}", r.status_code >= 400,
         "telegram")


def send_venue(to: str, pin: dict) -> None:
    """The centre or mandi as a venue: a map pin with its name and address, opening directions when tapped."""
    _call("sendVenue", {"chat_id": int(to.removeprefix("tg:")), "latitude": pin["lat"], "longitude": pin["lon"],
                        "title": pin["name"], "address": pin["address"]}, "map pin")


def _call(method: str, payload: dict, what: str) -> None:
    if not settings.telegram_bot_token:
        note(f"{what} not sent: TELEGRAM_BOT_TOKEN not set", True, "telegram")
        return
    with make_client(15) as c:
        r = request_with_retry(c, "POST", f"{API}/bot{settings.telegram_bot_token}/{method}", max_retries=2, json=payload)
    if r.status_code >= 400:
        note(f"{what} send failed: HTTP {r.status_code} {redact(r.text[:300])}", True, "telegram")
    else:
        note(f"{what} sent", channel="telegram")


def set_webhook(base_url: str) -> None:
    """Point the bot at this service (idempotent; runs on every Render start)."""
    try:
        with make_client(15) as c:
            r = request_with_retry(c, "POST", f"{API}/bot{settings.telegram_bot_token}/setWebhook", max_retries=2,
                                   json={"url": base_url.rstrip("/") + PATH, "secret_token": secret(),
                                         "allowed_updates": ["message"]})
        ok = r.status_code < 400 and r.json().get("ok")
        note("webhook set" if ok else f"webhook not set: HTTP {r.status_code} {redact(r.text[:300])}", not ok, "telegram")
    except Exception as e:     # never stop the service from starting over Telegram
        note(f"webhook not set: {type(e).__name__}", True, "telegram")
