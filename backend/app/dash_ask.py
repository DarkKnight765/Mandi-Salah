"""An official asks the dashboard in their own words ("सीतापुर में पिछले 10 दिन MSP से नीचे धान कहाँ बिका?").

The LLM only fills a fixed form: which of the dashboard's lists answers it, and for how many days. Crop and district
come from the same dictionaries as the farmer's questions (the model's guess only when they find no crop). Code then
builds that list from the dashboard and keeps the district's rows. The model never sees or writes a figure.
"""
import re

from . import crops, dashboard
from .engine import places
from .language import llm
from .language.rules_parser import parse, to_ascii_digits

KINDS = ("below_msp", "low", "check", "prices", "reporting")
SOURCE = {"below_msp": "below_msp", "low": "low", "check": "unusual", "prices": "map", "reporting": "reporting"}
MAX_ROWS = 200

SYSTEM = """An officer of Uttar Pradesh's agriculture department asks about recent mandi price data, in Hindi, \
Hinglish or English. Pick the one list that answers it: below_msp = sales below MSP while government buying is open; \
low = prices well below nearby mandis the same day (possible distress sales); check = prices that look like \
data-entry slips; prices = each mandi's latest price; reporting = how many mandis sent prices each day; none = none \
of these. crop = the crop asked about, or none. days = the period asked about in days (a week is 7, a fortnight 14, \
a month 30, today 1), or null if none is named."""

KEYWORDS = [   # the rules' pick when the LLM is unavailable; first match wins
    ("below_msp", ["msp", "एमएसपी", "समर्थन मूल्य"]),
    ("check", ["galat", "गलत", "ग़लत", "check", "जांच", "जाँच", "गड़बड़", "गडबड", "slip", "error", "unusual", "odd"]),
    ("low", ["sasta", "saste", "सस्ता", "सस्ते", "kam bhav", "kam daam", "कम भाव", "कम दाम", "distress", "low"]),
    ("reporting", ["report", "रिपोर्ट", "kitni mandi", "कितनी मंडी", "coverage", "bheja", "भेजा", "भेजे"]),
    ("prices", ["bhav", "भाव", "rate", "रेट", "daam", "दाम", "price"]),
]
PERIODS = [(r"(\d+)\s*(?:din|दिन|day)", None), (r"aaj|आज|today", 1), (r"hafte|हफ़्ते|हफ्ते|सप्ताह|week", 7),
           (r"mahine|महीने|माह|month", 30)]


def understand(text: str) -> dict:
    """{kind, crop, district, days, by}: kind is None when no list answers the question; crop is None only for
    reporting with no crop named."""
    s = parse(text)
    low = to_ascii_digits(text).lower()
    schema = {"type": "object", "additionalProperties": False, "required": ["kind", "crop", "days"],
              "properties": {"kind": {"type": "string", "enum": [*KINDS, "none"]},
                             "crop": {"type": "string", "enum": [*crops.keys(), "none"]},
                             "days": {"type": ["integer", "null"]}}}
    got = llm.structured(SYSTEM, text, schema) or {}
    if got.get("kind") in (*KINDS, "none"):
        kind, by = (None if got["kind"] == "none" else got["kind"]), llm.model_name()
    else:
        kind, by = next((k for k, words in KEYWORDS if any(w in low for w in words)), None), "rules"
    days = got.get("days") if isinstance(got.get("days"), int) and not isinstance(got.get("days"), bool) else None
    if days is None:
        for pattern, n in PERIODS:
            if m := re.search(pattern, low):
                days = n or int(m.group(1))
                break
    crop = s.crop or (got.get("crop") if got.get("crop") in crops.keys() else None)
    if not crop and kind != "reporting":      # reporting without a crop counts every mandi
        crop = "paddy"
    return {"kind": kind, "crop": crop, "district": s.district, "days": max(1, min(days or 7, 31)), "by": by}


def answer(con, today, text: str) -> dict:
    q = understand(text)
    out = {"understood": q, "rows": [], "total": 0}
    if not q["kind"]:
        return out
    d = dashboard.build(con, today, q["days"], q["crop"] or "paddy")
    rows = d[SOURCE[q["kind"]]]
    if q["district"] and q["kind"] != "reporting":       # reporting is counted for all UP only
        rows = [r for r in rows if places.same_district(r["district"] or "", q["district"])]
    if q["kind"] == "prices":
        rows = sorted(rows, key=lambda r: r["price"])
    if q["kind"] == "reporting":
        rows = [{"date": r["date"], "collected": r["collected"],
                 "mandis": r["crops"].get(q["crop"], 0) if q["crop"] else r["mandis"]} for r in rows]
    return out | {"rows": rows[:MAX_ROWS], "total": len(rows), "since": d["since"], "today": d["today"],
                  "msp": d["msp"], "source": d["source"]}
