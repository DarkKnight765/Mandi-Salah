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
    "bagpat": "baghpat",
    "gautambudhnagar": "gautambuddhanagar",
    "jyotibaphulenagar": "amroha",
    "kanshiramnagar": "kasganj",
    "mahamayanagar": "hathras",
    "siddharthanagar": "siddharthnagar",
    "chhatrapatishahujimaharajnagar": "amethi",
}

# UP's 18 revenue divisions (mandal) and their 75 districts. The state sets paddy purchase dates by division.
DIVISIONS = {
    "Agra": ["Agra", "Firozabad", "Mainpuri", "Mathura"],
    "Aligarh": ["Aligarh", "Etah", "Hathras", "Kasganj"],
    "Ayodhya": ["Ayodhya", "Ambedkar Nagar", "Amethi", "Barabanki", "Sultanpur"],
    "Azamgarh": ["Azamgarh", "Ballia", "Mau"],
    "Bareilly": ["Bareilly", "Budaun", "Pilibhit", "Shahjahanpur"],
    "Basti": ["Basti", "Sant Kabir Nagar", "Siddharthnagar"],
    "Chitrakoot": ["Banda", "Chitrakoot", "Hamirpur", "Mahoba"],
    "Devipatan": ["Gonda", "Bahraich", "Balrampur", "Shravasti"],
    "Gorakhpur": ["Gorakhpur", "Deoria", "Kushinagar", "Maharajganj"],
    "Jhansi": ["Jhansi", "Jalaun", "Lalitpur"],
    "Kanpur": ["Kanpur Nagar", "Kanpur Dehat", "Etawah", "Auraiya", "Farrukhabad", "Kannauj"],
    "Lucknow": ["Lucknow", "Hardoi", "Lakhimpur Kheri", "Rae Bareli", "Sitapur", "Unnao"],
    "Meerut": ["Meerut", "Baghpat", "Bulandshahr", "Gautam Buddha Nagar", "Ghaziabad", "Hapur"],
    "Mirzapur": ["Mirzapur", "Bhadohi", "Sonbhadra"],
    "Moradabad": ["Moradabad", "Amroha", "Bijnor", "Rampur", "Sambhal"],
    "Prayagraj": ["Prayagraj", "Fatehpur", "Kaushambi", "Pratapgarh"],
    "Saharanpur": ["Saharanpur", "Muzaffarnagar", "Shamli"],
    "Varanasi": ["Varanasi", "Chandauli", "Ghazipur", "Jaunpur"],
}
_DIVISION_OF = {}


def district_key(name: str) -> str:
    s = re.sub(r"\(.*?\)", "", name or "").lower()  # "Khiri (Lakhimpur)" -> "khiri"
    s = re.sub(r"[^a-z]", "", s)
    return ALIASES.get(s, s)


def same_district(a: str, b: str) -> bool:
    return district_key(a) == district_key(b)


def division(district: str | None) -> str | None:
    """The revenue division a district belongs to, whatever spelling the source uses."""
    if not _DIVISION_OF:
        _DIVISION_OF.update({district_key(d): div for div, ds in DIVISIONS.items() for d in ds})
    return _DIVISION_OF.get(district_key(district or ""))
