"""HTTP API. One endpoint does the whole job: the farmer's words in, advice out, and every answer logged.

Run: uvicorn app.main:app --reload   (from backend/)
"""
import json
import uuid
from datetime import date

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ValidationError

from . import dashboard, db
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
    return {"status": "ok", "id": advice_id, "slots": slots.model_dump(), **record, "names_hi": names_hi(facts)}


@app.get("/api/answer/{advice_id}")
def get_answer(advice_id: str, lang: str | None = None):
    """lang re-renders the saved answer in another language from the same facts (the dialect switch)."""
    row = db.connect().execute("SELECT * FROM advice_log WHERE id = ?", (advice_id,)).fetchone()
    if not row:
        raise HTTPException(404, "no such answer")
    rec = json.loads(row["recommendation_json"])
    if lang and lang in compose.LANGS and lang != rec["answer"]["lang"]:
        facts = dict(rec["facts"])
        if facts.get("price_date"):
            facts["price_date"] = date.fromisoformat(facts["price_date"])
        rec["answer"] = compose.render(facts, lang)
    return {"id": row["id"], "ts": row["ts"], "channel": row["channel"], "query": row["farmer_query"],
            "slots": json.loads(row["slots_json"]), **rec, "names_hi": names_hi(rec["facts"])}


def names_hi(facts: dict) -> dict[str, str]:
    """Devanagari names for every mandi on the page, for the Hindi interface."""
    markets = {o["market"] for o in facts.get("options") or []} | {facts.get("best_mandi"), facts.get("compare_mandi")}
    return {m: compose.mandi_name(m, "hi") for m in markets if m}


@app.get("/api/evidence")
def evidence():
    path = settings.data_dir / "evidence.json"
    if not path.exists():
        raise HTTPException(404, "backtest not run yet: python -m app.backtest")
    report = json.loads(path.read_text(encoding="utf-8"))
    rows = sorted(report.get("decisions", []), key=lambda r: r["date"])
    # the histogram needs every gain where the advice differed; the table only a recent sample
    report["all_gains_when_differed"] = [r["gain_per_qtl"] for r in rows if r["action"] != "sell_here"]
    report["decisions"] = rows[-40:]
    return report


@app.get("/api/dashboard")
def dashboard_view(days: int = 7):
    d = dashboard.build(db.connect(), today_ist(), max(1, min(days, 31)))
    d["names_hi"] = {r["market"]: compose.mandi_name(r["market"], "hi") for r in d["below_msp"] + d["unusual"]}
    return d
