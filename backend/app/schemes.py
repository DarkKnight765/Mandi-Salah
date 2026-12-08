"""Scheme questions answered with the government's own words.

data/schemes.yaml holds passages quoted word for word from official releases (PIB, All India Radio) and from news
reports of UP's announcements, each with its publisher, date and link. The LLM only picks which passage answers the
question, by id from a fixed list, or none; keyword rules stand in when it is down. The reply is that passage as
written, never a summary. With no passage that fits, the farmer gets the toll-free helpline.
"""
from functools import cache
from pathlib import Path

import yaml

from . import crops
from .engine import rules
from .language import llm
from .language.rules_parser import _has

FILE = Path(__file__).resolve().parent.parent / "data" / "schemes.yaml"


@cache
def passages() -> list[dict]:
    return yaml.safe_load(FILE.read_text(encoding="utf-8"))["passages"]


SYSTEM = """A farmer in Uttar Pradesh asks about a government scheme, MSP buying or payment, in Hindi, a dialect, \
Hinglish or English. Pick the one passage below that answers the question, by its id, or none if no passage answers \
it. Do not pick a passage only because it names the same crop.

{list}"""


def pick_llm(text: str) -> str | None:
    ids = [p["id"] for p in passages()]
    listing = "\n".join(f"{p['id']}: {p['about']} (crops: {', '.join(p['crops'])})" for p in passages())
    schema = {"type": "object", "additionalProperties": False, "required": ["pick"],
              "properties": {"pick": {"type": "string", "enum": [*ids, "none"]}}}
    got = llm.structured(SYSTEM.format(list=listing), text, schema)
    return got["pick"] if got and got.get("pick") in (*ids, "none") else None


def pick_rules(text: str) -> str:
    """The passage whose own words (whole words or phrases) the question uses most; a crop it names breaks ties.
    none when it uses none of them."""
    low = text.lower()
    crop = crops.find_crop(low)
    best, top = "none", (0, 0)
    for p in passages():
        score = (sum(_has(low, [w]) for w in p["words"]), crop in p["crops"])
        if score[0] and score > top:
            best, top = p["id"], score
    return best


KEEP = ("id", "title", "publisher", "official", "date", "url", "lang", "quote")


def for_crop(crop: str, n: int = 3) -> list[dict]:
    """The passages that name the crop, quoted as written: those about fewer crops first (a UP paddy notice before
    the national list of 14 kharif MSPs), then the newest. Code picks them; nothing is judged about eligibility."""
    hits = [p for p in passages() if crop in (p.get("crops") or [])]
    hits.sort(key=lambda p: (len(p["crops"]), -int(str(p["date"]).replace("-", ""))))
    return [{k: p[k] for k in KEEP} for p in hits[:n]]


def answer(text: str) -> dict:
    """{passage (or None), by, helpline}: by is the LLM's name or "rules"."""
    pick, by = pick_llm(text), llm.model_name()
    if pick is None:
        pick, by = pick_rules(text), "rules"
    hit = next((p for p in passages() if p["id"] == pick), None)
    return {"passage": {k: hit[k] for k in KEEP} if hit else None, "by": by,
            "helpline": rules.load("msp")["up_centres"]["helpline"]}
