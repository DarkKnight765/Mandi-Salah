"""The officials' brief at the top of the dashboard: one crop's week in three to five sentences.

Code picks the facts and fills them into fixed sentences; every figure comes from dashboard.build, the same numbers as
the tables under the brief. An LLM may only reword those sentences, under the number guard that checks the farmer's
answer (same placeholders, no digit of its own), and a second LLM call must agree that every figure still belongs to the
same fact (language/meaning.py); otherwise the fixed sentences are shown as they are.
"""
from collections import Counter
from datetime import date

from . import crops, dashboard
from .engine import places
from .language import compose, llm, meaning
from .language.numbers import format_inr
from .language.rules_parser import DISTRICTS

SYSTEM = """You reword a short weekly briefing for senior government officers in Uttar Pradesh, in {language}. \
Make it read as one crisp, formal paragraph. Keep the meaning exactly and keep the order of the facts; every figure \
and place stays with its own fact. Keep every placeholder in curly braces exactly as written, each one exactly once. Never write any digit or number yourself, and \
add no names, places, causes or advice of your own. Return only the reworded text."""
LANGS = {"hi": "formal Hindi in Devanagari", "en": "plain formal English"}

T = {
    "hi": {
        "below": "पिछले {days} दिनों में {mandis_below} मंडियों में {crop} MSP ({msp_rs}) से नीचे बिका, जबकि सरकारी ख़रीद "
                 "चालू है ({sales_below} बिक्री)। सबसे ज़्यादा कमी {worst_mandi} ({worst_district}) में रही: "
                 "{worst_gap_rs} प्रति क्विंटल।",
        "below_none": "पिछले {days} दिनों में सरकारी ख़रीद चालू रहते {crop} कहीं भी MSP ({msp_rs}) से नीचे नहीं बिका।",
        "low": "{low_mandis} मंडियों में भाव आस-पास की मंडियों से काफ़ी कम रहा; सबसे ज़्यादा मामले {low_district} ज़िले "
               "में ({low_district_n})।",
        "low_none": "किसी मंडी में भाव आस-पास की मंडियों से असामान्य रूप से कम नहीं रहा।",
        "check": "{checks} भाव शायद लिखने की गलती हैं; इन्हें जाँच लें।",
        "focus": "MSP से नीचे और कम भाव के सबसे ज़्यादा मामले {focus_district} ज़िले में हैं ({focus_n}); पहले वहीं ध्यान दें।",
        "coverage": "{report_date} को {reporting} मंडियों ने {crop} के भाव भेजे।",
    },
    "en": {
        "below": "In the last {days} days, {crop} sold below MSP ({msp_rs}) at {mandis_below} mandis while government "
                 "buying is open ({sales_below} sales). The largest shortfall was at {worst_mandi} ({worst_district}): "
                 "{worst_gap_rs} a quintal.",
        "below_none": "In the last {days} days, no {crop} sold below MSP ({msp_rs}) while government buying was open.",
        "low": "Prices were well below nearby mandis at {low_mandis} mandis, most often in {low_district} district "
               "({low_district_n} cases).",
        "low_none": "No mandi sold unusually far below its neighbours.",
        "check": "There are {checks} prices that look like data-entry slips and should be checked.",
        "focus": "{focus_district} district has the most sales below MSP or far below nearby mandis ({focus_n}); look there first.",
        "coverage": "On {report_date}, {reporting} mandis reported {crop} prices.",
    },
}

_cache: dict[tuple, dict] = {}


def facts(d: dict, lang: str) -> tuple[list[str], dict]:
    """The sentences that apply to this week's dashboard (d = dashboard.build) and their values, already formatted."""
    s, below, low = d["msp"], d["below_msp"], d["low"]
    crop = crops.name(d["crop"], lang)
    keys, vals = [], {"days": str(d["days"]), "crop": crop.lower() if lang == "en" else crop}
    place = lambda district: district_name(district, lang)
    if s["has_msp"] and s["buying_open"]:
        vals["msp_rs"] = f"₹{format_inr(s['msp'])}"
        if below:
            w = below[0]                                             # sorted by shortfall, largest first
            keys.append("below")
            vals.update(mandis_below=str(len({b["market"] for b in below})), sales_below=str(len(below)),
                        worst_mandi=compose.mandi_name(w["market"], lang), worst_district=place(w["district"]),
                        worst_gap_rs=f"₹{format_inr(w['gap'])}")
        else:
            keys.append("below_none")
    if low:
        district, n = Counter(u["district"] for u in low).most_common(1)[0]
        keys.append("low")
        vals.update(low_mandis=str(len({u["market"] for u in low})), low_district=place(district), low_district_n=str(n))
    else:
        keys.append("low_none")
    if d["unusual"]:
        keys.append("check")
        vals["checks"] = str(len(d["unusual"]))
    flagged = Counter(r["district"] for r in below + low).most_common(1)
    if below and flagged and flagged[0][1] >= 2:      # without MSP sales it would only repeat the low-price sentence
        keys.append("focus")
        vals.update(focus_district=place(flagged[0][0]), focus_n=str(flagged[0][1]))
    day = next((r for r in reversed(d["reporting"]) if r["collected"]), None)
    if day:
        keys.append("coverage")
        vals.update(report_date=compose.date_text(date.fromisoformat(day["date"]), lang, False),
                    reporting=str(day["crops"].get(d["crop"], 0)))
    return keys, vals


def district_name(district: str, lang: str) -> str:
    """The feed spells districts in English; the Hindi brief uses the Devanagari spelling the parser knows."""
    if lang == "en":
        return district
    words = next((w for k, w in DISTRICTS.items() if places.same_district(k, district)), [])
    return next((x for x in words if not x.isascii()), district)


def write(d: dict, lang: str, rephrase=None, check=meaning.kept) -> dict:
    """{text, by}: the fixed sentences, reworded when the rewording keeps every figure on its own fact
    (rephrase(text) -> str; check(original, reworded) -> bool)."""
    keys, vals = facts(d, lang)
    raw = " ".join(T[lang][k] for k in keys)
    text, by = compose.fill(raw, vals, lang), "rules"
    if rephrase and (candidate := rephrase(raw)) and compose.rephrase_is_safe(raw, candidate):
        reworded = compose.fill(candidate, vals, lang)
        if check(text, reworded):
            text, by = reworded, llm.model_name()
    return {"text": text, "by": by, "parts": keys, "since": d["since"], "today": d["today"]}


def get(con, today: date, crop: str, lang: str) -> dict:
    """Once a day per crop and language: the prices change only with the evening's snapshot (a redeploy)."""
    key = (today, crop, lang)
    if key in _cache:
        return _cache[key]
    rephrase = (lambda raw: llm.text(SYSTEM.format(language=LANGS[lang]), raw)) if llm.client() else None
    out = write(dashboard.build(con, today, 7, crop), lang, rephrase)
    if out["by"] != "rules" or not rephrase:      # a rewording that failed (a rate limit) gets another go next time
        if len(_cache) > 100:
            _cache.clear()
        _cache[key] = out
    return out
