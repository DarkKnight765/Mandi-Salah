"""Mandi coordinates from OpenStreetMap Nominatim (free; max 1 request/second; results cached in the mandis table).

Each result is tagged with how it was found. Demo-region mandis still need a manual check on a map.
"""
import re
import time

import httpx

from .http import request_with_retry

URL = "https://nominatim.openstreetmap.org/search"
# Agmarknet spellings that OpenStreetMap knows differently
QUERY_FIXES = {
    "Farukhabad APMC": "Farrukhabad, Uttar Pradesh",
    "Kamlaganj APMC": "Kamalganj, Farrukhabad, Uttar Pradesh",
    "Mohamadabad APMC": "Mohamdabad, Farrukhabad, Uttar Pradesh",
    "Viswan APMC": "Biswan, Sitapur, Uttar Pradesh",
    "Mishrit APMC": "Misrikh, Sitapur, Uttar Pradesh",
    "Mehmoodabad APMC": "Mahmudabad, Sitapur, Uttar Pradesh",
    "Tikonia APMC": "Tikunia, Lakhimpur Kheri, Uttar Pradesh",
    "Bishalpur APMC": "Bisalpur, Pilibhit, Uttar Pradesh",
    # found 2 Dec 2026: these had matched places near Lucknow (e.g. a "Sultanpur" village 21 km away)
    "Raibareilly APMC": "Rae Bareli, Uttar Pradesh",
    "Jayas APMC": "Jais, Amethi, Uttar Pradesh",
    "Bachranwa APMC": "Bachhrawan, Uttar Pradesh",
    "Sultanpur APMC": "Sultanpur, Sultanpur district, Uttar Pradesh",
    "Golagokarnath APMC": "Gola Gokarannath, Uttar Pradesh",
    "Paliakala APMC": "Palia Kalan, Uttar Pradesh",
}
FALLBACK_MAX_KM = 15   # a "district fallback" point is the district centre by definition; farther means a wrong match


# Agmarknet district spellings -> names OpenStreetMap knows
DISTRICT_QUERY = {
    "Ambedkarnagar": "Ambedkar Nagar", "Bhadohi(Sant Ravi Nagar)": "Bhadohi", "Bulandshahar": "Bulandshahr",
    "Chitrakut": "Chitrakoot", "Farukhabad": "Farrukhabad", "Gautam Budh Nagar": "Gautam Buddha Nagar",
    "Jalaun (Orai)": "Jalaun", "Kannuj": "Kannauj", "Kanpur": "Kanpur Nagar", "Khiri (Lakhimpur)": "Lakhimpur Kheri",
    "Lakhimpur": "Lakhimpur Kheri", "Mau(Maunathbhanjan)": "Mau", "Pillibhit": "Pilibhit", "Raebarelli": "Rae Bareli",
}
MAX_FROM_DISTRICT_KM = 70     # UP districts are roughly 50-90 km across
UP_BOX = (23.8, 30.5, 77.0, 84.7)  # lat min/max, lon min/max


def _in_up(p) -> bool:
    return bool(p) and UP_BOX[0] <= p[0] <= UP_BOX[1] and UP_BOX[2] <= p[1] <= UP_BOX[3]


def town_name(market: str) -> str:
    """'Hargaon (Laharpur) APMC' -> 'Hargaon'; 'Shahabad(New Mandi) APMC' -> 'Shahabad'."""
    s = re.sub(r"\(.*?\)", " ", market)
    s = re.sub(r"\bAPMC\b", " ", s, flags=re.I)
    return re.sub(r"\s+", " ", s).strip()


def lookup(client: httpx.Client, query: str, **kw) -> tuple[float, float] | None:
    resp = request_with_retry(client, "GET", URL, params={"q": query, "format": "json", "limit": 1,
                                                         "countrycodes": "in"}, **kw)
    if resp.status_code != 200:
        return None
    hits = resp.json()
    return (float(hits[0]["lat"]), float(hits[0]["lon"])) if hits else None


def geocode_missing(con, client: httpx.Client, log=print, pause: float = 1.1) -> int:
    fixes = ",".join("?" * len(QUERY_FIXES))
    rows = con.execute(f"SELECT name, district FROM mandis WHERE lat IS NULL OR "
                       f"(geocode_source = 'nominatim:district-fallback' AND name IN ({fixes})) ORDER BY district, name",
                       list(QUERY_FIXES)).fetchall()
    done = 0
    for r in rows:
        town = town_name(r["name"])
        district = re.sub(r"\(.*?\)", "", r["district"] or "").strip()
        attempts = [(QUERY_FIXES[r["name"]], "nominatim:spelling-fix")] if r["name"] in QUERY_FIXES else []
        attempts += [(f"{town}, {district}, Uttar Pradesh", "nominatim:town"),
                    (f"{town}, Uttar Pradesh", "nominatim:town-no-district"),
                    (f"{district}, Uttar Pradesh", "nominatim:district-fallback")]
        for query, how in attempts:
            hit = lookup(client, query)
            time.sleep(pause)
            if hit:
                move_mandi(con, r["name"], hit, how)
                con.commit()
                done += 1
                break
        else:
            log(f"  not found: {r['name']} ({r['district']})")
    return done


def fix_far_mandis(con, client: httpx.Client, log=print, pause: float = 1.1) -> int:
    """Catch mandis geocoded to a same-named place elsewhere (e.g. 'Muradabad' near Lucknow instead of Sambhal).

    Each district's centre is geocoded once (cached in `places`). A mandi farther than MAX_FROM_DISTRICT_KM from it
    is retried with the district in the query; a hit is kept only if it lands near that centre, else the mandi
    moves to the district centre and says so in geocode_source.
    """
    from ..db import now_utc
    from ..engine.geo import haversine_km

    def centre(district: str):
        q = f"{DISTRICT_QUERY.get(district, district)} district, Uttar Pradesh"
        row = con.execute("SELECT lat, lon FROM places WHERE query = ?", (q,)).fetchone()
        if row:
            return row["lat"], row["lon"]
        hit = lookup(client, q)
        time.sleep(pause)
        if _in_up(hit):
            con.execute("INSERT OR REPLACE INTO places VALUES (?, ?, ?, 'district-centre', ?)", (q, *hit, now_utc()))
            con.commit()
            return hit
        log(f"  district centre not found: {district}")
        return None

    fixed = 0
    rows = con.execute("SELECT name, district, lat, lon, geocode_source FROM mandis WHERE lat IS NOT NULL "
                       "ORDER BY district").fetchall()
    for r in rows:
        c = centre(r["district"])
        if not c:
            continue
        off = haversine_km(*c, r["lat"], r["lon"])
        if r["geocode_source"] == "nominatim:district-fallback" and off > FALLBACK_MAX_KM:
            log(f"  {r['name']} ({r['district']}): district fallback {off:.0f} km from the centre -> centre")
            move_mandi(con, r["name"], c, "nominatim:district-centre")
            fixed += 1
            continue
        if off <= MAX_FROM_DISTRICT_KM:
            continue
        district = DISTRICT_QUERY.get(r["district"], r["district"])
        hit = lookup(client, f"{town_name(r['name'])}, {district} district, Uttar Pradesh")
        time.sleep(pause)
        if hit and haversine_km(*c, *hit) <= MAX_FROM_DISTRICT_KM:
            new, how = hit, "nominatim:town-in-district"
        else:
            new, how = c, "nominatim:district-centre"
        log(f"  {r['name']} ({r['district']}): {off:.0f} km off -> {how}")
        move_mandi(con, r["name"], new, how)
        fixed += 1
    return fixed


def move_mandi(con, name: str, point, how: str) -> None:
    """New coordinates for a mandi, and drop the road distances cached for its old position."""
    con.execute("UPDATE mandis SET lat = ?, lon = ?, geocode_source = ? WHERE name = ?", (*point, how, name))
    con.execute("DELETE FROM road_km WHERE market = ?", (name,))
    con.commit()
