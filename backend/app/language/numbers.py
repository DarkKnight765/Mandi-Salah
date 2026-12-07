"""Indian number formatting (1,40,000) and Hindi number words for speech ("एक हज़ार दो सौ पंद्रह")."""
import re

DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")

# 0-99 are irregular in Hindi, so they're listed in full
_WORDS = ("शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस "
          "बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस "
          "पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस "
          "अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ "
          "चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर "
          "अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे "
          "बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे").split()
assert len(_WORDS) == 100

WORD_TO_NUMBER = {w: i for i, w in enumerate(_WORDS)}
# other spellings, and the Awadhi/Bhojpuri forms a phone recogniser writes down (पनरह, सोरह, पचीस)
WORD_TO_NUMBER.update({"पांच": 5, "छः": 6, "छे": 6, "सौ": 100, "पनरह": 15, "सोरह": 16, "बाइस": 22, "पचीस": 25,
                       "चालिस": 40})
# Roman-script number words, as farmers type them on WhatsApp and SMS ("das quintal", "pachchis kuntal"). Words that
# double as ordinary words ("bara" in "bara banki", "no") are left out; "do" and "saath" only count before a unit.
_ROMAN = {1: "ek", 2: "do", 3: "teen tin", 4: "char chaar", 5: "panch paanch pach", 6: "chhah chhe chah", 7: "saat",
          8: "aath", 9: "nau", 10: "das dus", 11: "gyarah gyara", 12: "barah", 13: "terah tera", 14: "chaudah chauda",
          15: "pandrah pandra panrah", 16: "solah sola", 17: "satrah satra", 18: "atharah athara", 19: "unnis unnees",
          20: "bees bis", 21: "ikkis", 22: "bais baais", 25: "pachis pachchis pacchis pachees", 30: "tees tis",
          35: "paintis paintees", 40: "chalis chaalis chalees chaalees", 45: "paintalis paitalis",
          50: "pachas pachaas", 55: "pachpan", 60: "saath sath", 70: "sattar", 75: "pachattar pachhattar",
          80: "assi assee", 90: "nabbe", 100: "sau"}
WORD_TO_NUMBER.update({w: n for n, words in _ROMAN.items() for w in words.split()})


def format_inr(n: float) -> str:
    """1215 -> '1,215'; 140000 -> '1,40,000'. Rounds to whole rupees."""
    s = str(abs(round(n)))
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        head = re.sub(r"(\d)(?=(\d{2})+$)", r"\1,", head)
        s = f"{head},{tail}"
    return ("-" if n < 0 else "") + s


def hindi_words(n: int) -> str:
    """Whole numbers to Hindi words, Indian grouping (hazaar, lakh, crore)."""
    n = int(round(n))
    if n < 0:
        return "माइनस " + hindi_words(-n)
    if n < 100:
        return _WORDS[n]
    parts = []
    for size, name in ((10_000_000, "करोड़"), (100_000, "लाख"), (1000, "हज़ार"), (100, "सौ")):
        if n >= size:
            parts.append(f"{hindi_words(n // size)} {name}")
            n %= size
    if n:
        parts.append(_WORDS[n])
    return " ".join(parts)


def to_ascii_digits(text: str) -> str:
    return text.translate(DEVANAGARI_DIGITS)
