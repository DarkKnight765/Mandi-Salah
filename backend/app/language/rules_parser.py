"""Rule-based understanding for Hindi, Awadhi, Bhojpuri and Hinglish. Works offline.

This is the fallback when the Claude API is unavailable; Claude is better with free-form speech.
Dialect markers are common, distinctive words; the lists need review by native speakers.
"""
import re

from ..engine.units import UNIT_ALIASES
from .numbers import WORD_TO_NUMBER, to_ascii_digits
from .slots import Slots

CROPS = {
    "potato": ["aloo", "alu", "aaloo", "potato", "आलू", "आलु"],
    "paddy": ["dhan", "dhaan", "paddy", "धान"],
    "wheat": ["gehun", "gehu", "gehoon", "gehoo", "wheat", "गेहूं", "गेहूँ", "गेहूं", "गोहूं"],
    "mustard": ["sarson", "sarso", "mustard", "rai", "सरसों", "सरसो", "राई", "लाही"],
    "onion": ["pyaj", "pyaaz", "pyaz", "piyaz", "onion", "प्याज", "प्याज़", "पियाज"],
}
VEHICLES = {
    "tractor_trolley": ["tractor", "trolley", "trali", "ट्रैक्टर", "ट्रेक्टर", "ट्राली", "ट्रॉली"],
    "pickup": ["pickup", "pick-up", "tempo", "chhota hathi", "पिकअप", "टेम्पो", "छोटा हाथी"],
    "truck": ["truck", "ट्रक"],
}
# Distinctive words per language (whole-word match). Hindi is the default when none match.
MARKERS = {
    "awadhi": ["hamre", "baatai", "ahai", "bechi", "ruki", "kai", "tohaar", "kaa kari",
               "हमरे", "बाटै", "बाटइ", "अहै", "हवै", "बेची", "रुकी", "कै", "तोहार", "का करी", "मा"],
    "bhojpuri": ["ba", "bate", "bani", "hamni", "hamra", "jaib", "raua", "rauwa", "hokhi", "karin", "bechin", "rukin", "lage",
                 "बा", "बाटे", "बानी", "हमनी", "हमरा", "जाइब", "रखीं", "रउआ", "रउरा", "होखी", "करीं", "बेचीं", "रुकीं", "लगे", "बाड़े", "नइखे"],
}
ENGLISH = ["should", "sell", "wait", "my", "have", "today", "store", "the"]
DISTRICTS = {
    "Lucknow": ["lucknow", "लखनऊ"], "Barabanki": ["barabanki", "बाराबंकी"], "Sitapur": ["sitapur", "सीतापुर"],
    "Unnao": ["unnao", "उन्नाव"], "Rae Bareli": ["raebareli", "rae bareli", "रायबरेली"],
    "Hardoi": ["hardoi", "हरदोई"], "Kheri": ["lakhimpur", "kheri", "लखीमपुर", "खीरी"],
    "Ayodhya": ["ayodhya", "faizabad", "अयोध्या", "फैजाबाद"], "Sultanpur": ["sultanpur", "सुल्तानपुर"],
    "Kanpur Nagar": ["kanpur", "कानपुर"], "Agra": ["agra", "आगरा"],
    "Farrukhabad": ["farrukhabad", "farukhabad", "फर्रुखाबाद"], "Kannauj": ["kannauj", "कन्नौज"],
}

_TOKEN = re.compile(r"[\wऀ-ॿ]+", re.UNICODE)
_UNIT_WORDS = sorted(UNIT_ALIASES, key=len, reverse=True)
_QTY = re.compile(r"(\d+(?:\.\d+)?)\s*(" + "|".join(map(re.escape, _UNIT_WORDS)) + r")", re.IGNORECASE)


def _has(text: str, words: list[str]) -> bool:
    tokens = set(_TOKEN.findall(text))
    for w in words:
        if " " in w or "-" in w:
            if w in text:
                return True
        elif w in tokens:
            return True
    return False


def dialect_scores(text: str) -> dict[str, int]:
    """How many of each dialect's own words the text uses."""
    tokens = _TOKEN.findall(text.lower())
    joined = f" {' '.join(tokens)} "        # a phrase counts only as whole words: Awadhi "का करी" is not in "का करीं"
    return {lang: sum(1 for w in words if (f" {w} " in joined if " " in w else w in tokens))
            for lang, words in MARKERS.items()}


def detect_language(text: str) -> str:
    tokens = _TOKEN.findall(text.lower())
    scores = dialect_scores(text)
    best = max(scores, key=scores.get)
    if scores[best] > 0 and scores[best] > min(scores.values()):
        return best
    if scores[best] > 0:  # tie between dialects: prefer the one with more unique hits; fall back to Hindi
        return "hi"
    ascii_share = sum(c.isascii() for c in text) / max(len(text), 1)
    if ascii_share > 0.9 and sum(t in ENGLISH for t in tokens) >= 2:
        return "en"
    return "hi"


def _words_to_digits(text: str) -> str:
    """'चालीस कुंतल' -> '40 कुंतल' (single-word numbers only; good enough as a fallback)."""
    return " ".join(str(WORD_TO_NUMBER[t]) if t in WORD_TO_NUMBER else t for t in text.split())


def parse(text: str) -> Slots:
    raw = to_ascii_digits(text)
    low = _words_to_digits(raw.lower())
    s = Slots(language=detect_language(raw), parser="rules")

    for crop, words in CROPS.items():
        if _has(low, words):
            s.crop = crop
            break
    if s.crop == "paddy" and _has(low, ["grade a", "ग्रेड ए", "fine", "महीन"]):
        s.variety = "grade_a"

    m = _QTY.search(low)
    if m:
        s.quantity = float(m.group(1))
        s.unit = UNIT_ALIASES[m.group(2).lower()]

    for veh, words in VEHICLES.items():
        if _has(low, words):
            s.vehicle = veh
            break

    for name, words in DISTRICTS.items():
        if _has(low, words):
            s.district = name
            break

    if _has(low, ["msp", "एमएसपी", "समर्थन मूल्य", "sarkari kharid", "सरकारी खरीद"]):
        s.intent = "msp"
    elif _has(low, ["bechu", "bechun", "becho", "ruku", "rukun", "sell", "wait", "hold", "store", "cold",
                    "बेचूं", "बेचूँ", "बेचें", "रुकूं", "रुकूँ", "रुकें", "कोल्ड", "बेची", "रुकी", "बेचीं", "रुकीं"]):
        s.intent = "advice"
    elif _has(low, ["bhav", "rate", "daam", "भाव", "रेट", "दाम"]):
        s.intent = "price"

    if _has(low, ["aaj", "today", "आज"]):
        s.sell_within_days = 0
    elif _has(low, ["kal", "कल"]):
        s.sell_within_days = 1
    elif _has(low, ["hafte", "hafta", "week", "हफ्ते", "हफ़्ते", "हफ्ता"]):
        s.sell_within_days = 7
    return s
