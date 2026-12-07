"""Where the farmer is, and how far each mandi is by road.

Road km comes from the public OSRM server and is cached. If OSRM can't be reached, the distance is estimated as
straight line x 1.3 and flagged 'estimate', so the answer can say so. Estimates are not cached.
"""
import math

import httpx

from ..collectors.geocode import lookup as nominatim
from ..collectors.http import request_with_retry
from ..db import now_utc
from .places import same_district

OSRM_TABLE = "https://router.project-osrm.org/table/v1/driving/"
ROAD_FACTOR = 1.3  # straight line -> road; a rough rule for UP plains, used only as a flagged fallback


def district_at(con, origin: dict) -> str | None:
    """The district of the mandi nearest a point: a shared location comes without one. Near a district border this
    can name the neighbour (the MSP window then follows that district)."""
    rows = con.execute("SELECT district, lat, lon FROM mandis WHERE lat IS NOT NULL").fetchall()
    best = min(rows, key=lambda r: haversine_km(origin["lat"], origin["lon"], r["lat"], r["lon"]), default=None)
    return best["district"] if best else None


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = (math.sin((p2 - p1) / 2) ** 2
         + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2)
    return 2 * 6371.0 * math.asin(math.sqrt(a))


def locate(con, client: httpx.Client | None, village: str | None = None, district: str | None = None) -> dict | None:
    """-> {lat, lon, label, how}. Cached; works offline for districts via the centre of their mandis."""
    tries = []
    if village:
        tries.append((f"{village}, {district}, Uttar Pradesh" if district else f"{village}, Uttar Pradesh",
                      village, "village"))
    if district:
        tries.append((f"{district}, Uttar Pradesh", district, "district"))
    for query, label, how in tries:
        row = con.execute("SELECT lat, lon, how FROM places WHERE query = ?", (query,)).fetchone()
        if row:
            return {"lat": row["lat"], "lon": row["lon"], "label": label, "how": row["how"]}
        if client is None:
            continue
        try:
            # a farmer is waiting (a phone call gives up after about 15 s): one quick try, else the fallbacks below
            hit = nominatim(client, query, max_retries=0, timeout=4)
        except httpx.HTTPError:
            hit = None
        if hit:
            con.execute("INSERT OR REPLACE INTO places VALUES (?, ?, ?, ?, ?)", (query, *hit, how, now_utc()))
            con.commit()
            return {"lat": hit[0], "lon": hit[1], "label": label, "how": how}
    if district:  # offline: centre of the district's geocoded mandis
        pts = [(r["lat"], r["lon"]) for r in con.execute("SELECT district, lat, lon FROM mandis WHERE lat IS NOT NULL")
               if same_district(r["district"] or "", district)]
        if pts:
            return {"lat": sum(p[0] for p in pts) / len(pts), "lon": sum(p[1] for p in pts) / len(pts),
                    "label": district, "how": "district-mandis-centre"}
    return None


def road_km(con, client: httpx.Client | None, origin: dict, mandis: list[dict], *, retries: int = 0,
            timeout: float = 4) -> dict[str, tuple[float, str]]:
    """market -> (km, 'road' | 'estimate'). The defaults suit a waiting farmer: one quick try, else the estimate;
    the overnight roads collector passes more patient ones."""
    key = f"{origin['lat']:.3f},{origin['lon']:.3f}"
    out = {r["market"]: (r["km"], "road")
           for r in con.execute("SELECT market, km FROM road_km WHERE origin = ?", (key,))
           if r["market"] in {m["market"] for m in mandis}}
    todo = [m for m in mandis if m["market"] not in out]
    if todo and client is not None:
        coords = ";".join(f"{p['lon']},{p['lat']}" for p in [origin, *todo])
        try:
            resp = request_with_retry(client, "GET", OSRM_TABLE + coords, max_retries=retries,
                                      params={"sources": "0", "annotations": "distance"}, timeout=timeout)
            dist = resp.json().get("distances", [[]])[0] if resp.status_code == 200 else []
        except (httpx.HTTPError, ValueError):
            dist = []
        for m, metres in zip(todo, dist[1:]):
            if metres is not None:
                out[m["market"]] = (metres / 1000, "road")
                con.execute("INSERT OR REPLACE INTO road_km VALUES (?, ?, ?, ?)",
                            (key, m["market"], metres / 1000, now_utc()))
        con.commit()
    for m in mandis:
        if m["market"] not in out:
            out[m["market"]] = (haversine_km(origin["lat"], origin["lon"], m["lat"], m["lon"]) * ROAD_FACTOR,
                                "estimate")
    return out
