"""Telegram channel: only Telegram's secret header is answered, the WhatsApp conversation in a private chat, one reply
per update, and the webhook pointed at the service."""
import json

import httpx
import pytest

from app import main, telegram
from app.config import settings
from app.language import compose
from test_decide import NEAR, con, roads  # noqa: F401  (con and roads are fixtures)
from test_whatsapp import api  # noqa: F401  (fixture)

CHAT = 512345678


@pytest.fixture
def bot(api, monkeypatch):  # noqa: F811
    monkeypatch.setattr(settings, "telegram_bot_token", "123456:test-token")
    api.tg = []
    monkeypatch.setattr(telegram, "send_text", lambda to, body: api.tg.append((to, body)))
    return api


def post(api, update_id, secret=None, chat_type="private", **message):
    body = {"update_id": update_id, "message": {"message_id": update_id, "date": 1, "from": {"id": CHAT},
                                                "chat": {"id": CHAT, "type": chat_type}, **message}}
    return api.post("/api/telegram/webhook", json=body,
                    headers={"X-Telegram-Bot-Api-Secret-Token": secret or telegram.secret()})


def test_only_telegrams_secret_is_answered(bot):
    assert bot.post("/api/telegram/webhook", json={"update_id": 1}).status_code == 403          # no header
    assert post(bot, 1, secret="guess", text="hi").status_code == 403
    assert post(bot, 2, chat_type="group", text="hi").status_code == 200 and bot.tg == []       # groups: ignored


def test_a_farmer_chats_in_pieces_and_gets_the_answer(bot):
    t = compose.templates()
    post(bot, 1, text="/start")
    assert bot.tg[-1] == (f"tg:{CHAT}", t["hi"]["wa_welcome"])
    post(bot, 2, text="Hamre paas 40 kuntal aloo hai")
    assert bot.tg[-1][1] == t["awadhi"]["wa_need_location"]
    post(bot, 3, location={"latitude": NEAR["lat"], "longitude": NEAR["lon"]})
    body = bot.tg[-1][1]
    row = main.db.connect().execute("SELECT * FROM advice_log WHERE channel = 'telegram'").fetchone()
    assert "मंडी मा" in body and body.endswith(f"/answer/{row['id']}")
    assert json.loads(row["recommendation_json"])["facts"]["best_mandi"] == "Far APMC"   # the same engine

    n = len(bot.tg)
    post(bot, 3, location={"latitude": NEAR["lat"], "longitude": NEAR["lon"]})          # Telegram retries: one reply
    post(bot, 4, voice={"file_id": "v", "duration": 3})
    assert len(bot.tg) == n + 1 and bot.tg[-1][1] == t["awadhi"]["wa_voice_failed"]
    bot.heard["v2"] = "मेरे पास चालीस क्विंटल आलू है, लखनऊ"
    post(bot, 5, voice={"file_id": "v2", "duration": 4})
    assert bot.tg[-1][1].startswith("🎤 “मेरे पास चालीस क्विंटल आलू है, लखनऊ”\n→ आलू · 40 क्विंटल · लखनऊ")
    assert "स्रोत" in bot.tg[-1][1]
    bot.heard["v3"] = "धान"                                             # a follow-up: only the crop changes
    post(bot, 6, voice={"file_id": "v3", "duration": 1})
    assert "→ धान · 40 क्विंटल · लखनऊ" in bot.tg[-1][1]                   # the remembered quantity and place show too


def test_webhook_and_replies_go_to_telegram(monkeypatch):
    sent = []

    def server(req):
        sent.append((str(req.url), json.loads(req.content)))
        return httpx.Response(200, json={"ok": True, "result": True})
    real = httpx.Client
    monkeypatch.setattr(telegram, "make_client", lambda timeout: real(transport=httpx.MockTransport(server)))
    monkeypatch.setattr(settings, "telegram_bot_token", "123456:test-token")

    telegram.set_webhook("https://mandi.example/")
    url, body = sent[-1]
    assert url == "https://api.telegram.org/bot123456:test-token/setWebhook"
    assert body == {"url": "https://mandi.example/api/telegram/webhook", "secret_token": telegram.secret(),
                    "allowed_updates": ["message"]}
    telegram.send_text(f"tg:{CHAT}", "नमस्ते")
    assert sent[-1] == ("https://api.telegram.org/bot123456:test-token/sendMessage", {"chat_id": CHAT, "text": "नमस्ते"})
