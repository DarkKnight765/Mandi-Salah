"""District names differ across Agmarknet, census (CEDA), and news sources. district_key() maps them to one key."""
import re

ALIASES = {
    "raebarelli": "raebareli", "raebareilly": "raebareli",
    "farukhabad": "farrukhabad",
    "kannuj": "kannauj",
    "khiri": "kheri", "lakhimpur": "kheri", "lakhimpurkheri": "kheri",
    "faizabad": "ayodhya",
    "kanpur": "kanpurnagar",
    "bulandshahar": "bulandshahr",
    "pillibhit": "pilibhit",
    "chitrakut": "chitrakoot",
    "allahabad": "prayagraj",
    "badaun": "budaun",
    "santravidasnagar": "bhadohi",
    "mahrajganj": "maharajganj",
}


def district_key(name: str) -> str:
    s = re.sub(r"\(.*?\)", "", name or "").lower()  # "Khiri (Lakhimpur)" -> "khiri"
    s = re.sub(r"[^a-z]", "", s)
    return ALIASES.get(s, s)


def same_district(a: str, b: str) -> bool:
    return district_key(a) == district_key(b)
