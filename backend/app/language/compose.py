"""Turns the engine's facts into a reply in Hindi, Awadhi, Bhojpuri or English.

Templates hold {placeholders}; code fills every number. Claude may rephrase a template for natural wording, but the
rephrase is accepted only if it keeps exactly the same placeholders and contains no digits, so the model can't
introduce or alter a number.
"""
import re
from collections import Counter
from datetime import date
from functools import lru_cache

import yaml

from .. import crops
from ..config import BACKEND
from .numbers import format_inr, hindi_words

LANGS = ("hi", "awadhi", "bhojpuri", "en")
MONEY = {"gain_per_qtl", "gain_total", "p10", "p90", "hold_cost", "msp"}
COUNTS = {"hold_days", "hold_wins", "out_of", "window_days"}
NO_ANSWER = ("no_price", "no_location", "msp_only")   # actions with no mandi to recommend
_PH = re.compile(r"\{(\w+)\}")
_DIGIT = re.compile(r"[0-9०-९]")
AND = {"hi": "और", "awadhi": "अउर", "bhojpuri": "आ", "en": "and"}


@lru_cache
def templates() -> dict:
    return yaml.safe_load((BACKEND / "data" / "language" / "templates.yaml").read_text(encoding="utf-8"))


def _script(lang: str) -> str:
    return "en" if lang == "en" else "hi"


def mandi_name(name: str, lang: str) -> str:
    if lang != "en":
        local = templates()["names"]["mandis"].get(name)
        if local:
            return local
    return re.sub(r"\s*APMC$", "", name).strip()


def date_text(d: date, lang: str, voice: bool = False) -> str:
    if lang == "en":
        return f"{d.day} {d.strftime('%b')} {d.year}"
    month = templates()["names"]["months_hi"][d.month - 1]
    if voice:
        return f"{hindi_words(d.day)} {month} {hindi_words(d.year)}"
    return f"{d.day} {month} {d.year}"


def format_value(key: str, value, lang: str, voice: bool) -> str:
    if key in MONEY:
        if voice:
            return f"{hindi_words(value)} रुपये" if lang != "en" else f"{format_inr(value)} rupees"
        return f"₹{format_inr(value)}"
    if key in COUNTS:
        return hindi_words(value) if (voice and lang != "en") else str(int(value))
    if isinstance(value, date):
        return date_text(value, lang, voice)
    if voice and lang != "en":         # a variety name like "पूसा 1121", read out as words
        return re.sub(r"\d+", lambda m: hindi_words(int(m.group())), str(value))
    return str(value)


def fill(template: str, values: dict, lang: str, voice: bool = False) -> str:
    def sub(m):
        key = m.group(1)
        if key not in values:
            raise KeyError(f"template needs {{{key}}}")
        return format_value(key, values[key], lang, voice)
    return _PH.sub(sub, template)


def rephrase_is_safe(original: str, candidate: str) -> bool:
    """Same placeholders, same counts, and no digits of its own."""
    return Counter(_PH.findall(original)) == Counter(_PH.findall(candidate)) and not _DIGIT.search(
        _PH.sub("", candidate))


def plan_parts(facts: dict) -> list[str]:
    """Which template keys make up this answer, in reading order."""
    no_answer = facts["action"] in NO_ANSWER
    parts = [] if facts["action"] == "msp_only" else [facts["action"] if no_answer else f"action_{facts['action']}"]
    if not no_answer:
        found = facts.get("variety_found")
        if found is not None:
            parts.append("variety_used" if found else "variety_missing")
        elif facts.get("nearby_varieties"):
            parts.append("variety_hint")
        parts.append("outlook" if facts.get("p10") is not None else "outlook_unavailable")
    msp = facts.get("msp") or {}
    if msp.get("known"):
        if not msp.get("has_msp"):
            parts.append("msp_none")
        else:
            # closed only when we know the purchase dates; otherwise say we don't have them
            parts.append("msp_open" if msp.get("procurement_open") else "msp_closed" if msp.get("window") else "msp_no_dates")
    if not no_answer:
        parts.append("source")
        if facts.get("assumed"):
            parts.append("assumed_note")
    return parts


def values_for(facts: dict, lang: str) -> dict:
    t = templates()["names"]
    msp = facts.get("msp") or {}
    vals = {k: facts[k] for k in MONEY | COUNTS if facts.get(k) is not None}
    crop = facts["crop"]
    vals.update({"crop": crops.name(crop, lang), "out_of": 10})
    if facts.get("variety") in crops.varieties(crop):
        vals["variety"] = crops.variety_name(crop, facts["variety"], lang)
    if facts.get("compared_variety"):
        vals["compared"] = facts["compared_variety"][_script(lang)]
    if nearby := [crops.variety_name(crop, v, lang) for v in facts.get("nearby_varieties") or []]:
        vals["examples"] = nearby[0] if len(nearby) == 1 else f"{', '.join(nearby[:-1])} {AND[lang]} {nearby[-1]}"
    if facts.get("best_mandi"):
        vals.update({
            "best_mandi": mandi_name(facts["best_mandi"], lang),
            "compare_mandi": mandi_name(facts.get("compare_mandi") or facts["best_mandi"], lang),
            "source": t["sources"][facts["source"]][_script(lang)],
            "price_date": facts["price_date"],
        })
    if msp.get("has_msp"):
        vals["msp"] = msp["msp_rs_per_qtl"]
        if msp.get("window"):
            vals["window_end"] = date.fromisoformat(msp["window"]["end"])
    return vals


def render(facts: dict, lang: str, voice: bool = False, rephrase=None, dialect_fallback: bool = False) -> dict:
    """rephrase: optional callable(template_text, lang) -> str, e.g. Claude. Unsafe rephrases are discarded."""
    lang = lang if lang in LANGS else "hi"
    tset = templates()[lang]
    keys = plan_parts(facts)
    raw = " ".join(tset[k] for k in keys)
    used_llm = False
    if rephrase:
        candidate = rephrase(raw, lang)
        if candidate and rephrase_is_safe(raw, candidate):
            raw, used_llm = candidate, True
    vals = values_for(facts, lang)
    prefix = templates()["hi"]["dialect_fallback"] + " " if dialect_fallback and lang == "hi" else ""
    text = prefix + fill(raw, vals, lang, voice)
    # each template part on its own (the page leads with the action sentence); a rephrase merges them, so none then
    part_texts = [] if used_llm else [fill(tset[k], vals, lang, voice) for k in keys]
    # the same answer with numbers and dates as words, for text-to-speech (web "listen" button, IVR)
    voice_text = prefix + fill(raw, vals, lang, True)
    return {"lang": lang, "text": text, "parts": keys, "part_texts": part_texts, "rephrased_by_llm": used_llm,
            "wording_reviewed": bool(tset.get("reviewed")), "voice_text": voice_text}
