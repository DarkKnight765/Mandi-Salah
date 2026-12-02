"""HTTP API. One endpoint does the whole job: the farmer's words in, advice out, and every answer logged.

Run: uvicorn app.main:app --reload   (from backend/)
"""
import json
import uuid

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ValidationError

from . import db
from .collectors.http import make_client
from .config import settings
from .engine.decide import decide, today_ist
from .language import compose, llm, parse
from .language.slots import Slots

app = FastAPI(title="Mandi Salah API")


class AskIn(BaseModel):
    text: str | None = None      # the farmer's words: typed, or from speech-to-text
    slots: dict | None = None    # fields from the web form; they override what was parsed from text
    lat: float | None = None     # device location, if the farmer shared it
    lon: float | None = None
    lang: str | None = None      # force the answer language: hi | awadhi | bhojpuri | en
    channel: str = "web"


@app.get("/api/health")
def health():
    latest = db.connect().execute("SELECT max(date) FROM prices WHERE source = 'datagov'").fetchone()[0]
    return {"ok": True, "latest_price_date": latest}


@app.post("/api/ask")
def ask(body: AskIn):
    if not (body.text or body.slots):
        raise HTTPException(422, "send text or slots")
    slots = parse.parse_query(body.text) if body.text else Slots()
    if body.slots:
        try:
            slots = Slots(**{**slots.model_dump(), **body.slots})
        except ValidationError as e:
            raise HTTPException(422, str(e))
    origin = ({"lat": body.lat, "lon": body.lon, "label": "your location", "how": "device"}
              if body.lat is not None and body.lon is not None else None)
    missing = [m for m in slots.missing() if not (m == "location" and origin)]
    if missing:
        return {"status": "need_more", "missing": missing, "slots": slots.model_dump()}

    con = db.connect()
    with make_client(20) as client:
        facts = decide(con, slots, today=today_ist(), origin=origin, client=client)
    answer = compose.render(facts, body.lang or slots.language,
                            rephrase=parse.claude_rephrase if llm.client() else None)
    record = json.loads(json.dumps({"facts": facts, "answer": answer}, default=str, ensure_ascii=False))
    advice_id = uuid.uuid4().hex[:12]
    con.execute("INSERT INTO advice_log VALUES (?, ?, ?, ?, ?, ?, ?)",
                (advice_id, db.now_utc(), body.channel, body.text, slots.model_dump_json(),
                 json.dumps(record, ensure_ascii=False),
                 settings.claude_model if slots.parser == "claude" else "rules"))
    con.commit()
    return {"status": "ok", "id": advice_id, "slots": slots.model_dump(), **record}


@app.get("/api/answer/{advice_id}")
def get_answer(advice_id: str):
    row = db.connect().execute("SELECT * FROM advice_log WHERE id = ?", (advice_id,)).fetchone()
    if not row:
        raise HTTPException(404, "no such answer")
    return {"id": row["id"], "ts": row["ts"], "channel": row["channel"], "query": row["farmer_query"],
            "slots": json.loads(row["slots_json"]), **json.loads(row["recommendation_json"])}
