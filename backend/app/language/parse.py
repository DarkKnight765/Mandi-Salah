"""Question -> Slots. The LLM first (handles free speech in all three languages), rules as the fallback."""
from pydantic import ValidationError

from . import llm, rules_parser
from .slots import Slots


def _nullable(schema: dict) -> dict:
    return {"anyOf": [schema, {"type": "null"}]}


SLOT_SCHEMA = {
    "type": "object",
    "properties": {
        "language": {"type": "string", "enum": ["hi", "awadhi", "bhojpuri", "en"]},
        "intent": {"type": "string", "enum": ["advice", "price", "msp", "other"]},
        "crop": _nullable({"type": "string", "enum": ["potato", "paddy", "wheat", "mustard", "onion"]}),
        "variety": _nullable({"type": "string", "enum": ["common", "grade_a"]}),
        "quantity": _nullable({"type": "number"}),
        "unit": _nullable({"type": "string", "enum": ["qtl", "kg", "tonne", "bag"]}),
        "village": _nullable({"type": "string"}),
        "district": _nullable({"type": "string"}),
        "vehicle": _nullable({"type": "string", "enum": ["tractor_trolley", "pickup", "truck"]}),
        "sell_within_days": _nullable({"type": "integer"}),
    },
    "required": ["language", "intent", "crop", "variety", "quantity", "unit", "village", "district", "vehicle",
                 "sell_within_days"],
    "additionalProperties": False,
}

PARSE_SYSTEM = """You read a question from a farmer in Uttar Pradesh, India, and fill in fields. The text may come \
from speech recognition and contain errors. It may be in Hindi, Awadhi, Bhojpuri, Hinglish or English, in Devanagari \
or Roman script.

Fields:
- language: the language the farmer spoke. "awadhi" for Awadhi (e.g. hamre, bechi, ruki, mā, kai, ahai), "bhojpuri" \
for Bhojpuri (e.g. bā, bāte, bānī, hamnī, raua, karīṁ, laage), "hi" for standard Hindi or Hinglish, "en" for English.
- intent: "advice" if they want to know whether to sell, wait, store or move the crop; "price" if they only ask the \
rate; "msp" if they ask about MSP or government purchase; otherwise "other".
- crop: aloo -> potato, dhan -> paddy, gehun -> wheat, sarson/rai/lahi -> mustard, pyaj -> onion. null if not said.
- variety: paddy only, "grade_a" if they say grade A or fine/mahin, "common" if they say common/mota; else null.
- quantity and unit: only what they said. kuntal/quintal -> qtl, kilo -> kg, ton -> tonne, bori/bora/bag -> bag. \
Never convert units and never guess a quantity.
- village and district: place names they mention, district in its usual English spelling (e.g. Barabanki, \
Sitapur, Lucknow). A named village or town goes in village, even if you know its district; fill district only with \
a district they named. null if not said.
- vehicle: tractor/trolley -> tractor_trolley, pickup/tempo/chhota hathi -> pickup, truck -> truck. null if not said.
- sell_within_days: aaj/today -> 0, kal/tomorrow -> 1, is hafte/this week -> 7. null if not said.

Return only the fields. Do not answer the question."""


def parse_query(text: str) -> Slots:
    rules = rules_parser.parse(text)
    data = llm.structured(PARSE_SYSTEM, text, SLOT_SCHEMA)
    if not data:
        return rules
    try:
        slots = Slots(**data, parser="llm")
    except ValidationError:
        return rules
    # the dictionary-based district and vehicle matches are reliable; use them to fill gaps
    for field in ("crop", "quantity", "unit", "district", "vehicle"):
        if getattr(slots, field) is None and getattr(rules, field) is not None:
            setattr(slots, field, getattr(rules, field))
    # models mix up Awadhi, Bhojpuri and Hindi (gpt-oss on Groq, 4 Dec: one miss each way); a dialect the rules
    # pick out with two or more of its own words outvotes the model
    if rules.language in ("awadhi", "bhojpuri") and rules_parser.dialect_scores(text)[rules.language] >= 2:
        slots.language = rules.language
    return slots


REPHRASE_SYSTEM = """You rewrite a short advice message for a farmer so it sounds natural when read aloud in {language}. \
Keep the meaning exactly. Keep every placeholder in curly braces exactly as written, each one exactly once. \
Never write any digit or number yourself; numbers only come from the placeholders. Keep it short and plain. \
Return only the rewritten message."""

LANG_NAMES = {"hi": "simple Hindi", "awadhi": "Awadhi (as spoken around Lucknow and Barabanki)",
              "bhojpuri": "Bhojpuri (as spoken in eastern Uttar Pradesh)", "en": "plain English"}


def claude_rephrase(template_text: str, lang: str) -> str | None:
    return llm.text(REPHRASE_SYSTEM.format(language=LANG_NAMES.get(lang, "simple Hindi")), template_text)
