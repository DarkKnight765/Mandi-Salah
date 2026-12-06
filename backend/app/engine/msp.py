"""MSP and government buying from data/rules/msp.yaml. Deterministic; the LLM never decides this.

How the government buys a crop (`buying` in the rules):
  centres  UP's agencies buy at purchase centres in an announced window (paddy now; wheat in spring)
  pss      central agencies buy under PM-AASHA's Price Support Scheme, only when the state asks (pulses, oilseeds)
  cci      the Cotton Corporation of India buys at MSP when prices fall to it
  none     an MSP is announced but no agency buys the crop in UP (barley, cotton)

status: open | upcoming | over (the farmer's window) · no_dates (none announced) · not_here (windows exist, none for
this district: coarse grains are bought only in listed districts)
"""
import csv
import gzip
from datetime import date
from functools import lru_cache

from ..config import settings
from . import rules
from .geo import ROAD_FACTOR, haversine_km
from .places import division, same_district

CENTRE_MAX_KM = 60     # straight line; past this the nearest mandi stands in for the centre trip


def msp_status(crop: str, on: date, variety: str | None = None, district: str | None = None) -> dict:
    cfg = rules.load("msp")
    c = cfg["crops"].get(crop.lower())
    checked = str(cfg["checked_on"])
    if c is None:
        return {"crop": crop, "known": False, "has_msp": False,
                "note": "We don't have verified MSP rules for this crop.", "checked_on": checked}
    if not c.get("msp"):
        schemes = c.get("schemes", [])
        return {"crop": crop, "known": True, "has_msp": False, "note": c["note"], "source": c["source"],
                "source_url": c["source_url"], "checked_on": checked, "schemes": schemes,
                "scheme_info": {s: cfg["schemes"][s] for s in schemes}}

    msp_table = c["msp"]
    key = (variety or "").lower().replace(" ", "_").replace("-", "_")
    windows = c.get("windows", [])
    window = _window_for(windows, district, on)
    status = ("not_here" if windows and not window else "no_dates" if not window else
              "upcoming" if on < window["start"] else "over" if on > window["end"] else "open")
    out = {
        "crop": crop, "known": True, "has_msp": True, "season": c["season"],
        "msp_rs_per_qtl": msp_table.get(key) or msp_table.get("common") or msp_table.get("default"),
        "msp_table": msp_table, "buying": c.get("buying", "pss"),
        "procurement_open": status == "open", "status": status,
        "window": {k: str(v) if isinstance(v, date) else v for k, v in window.items()
                   if k not in ("districts", "divisions")} if window else None,
        "note": c.get("note", ""), "procurement_note": c.get("note", ""),
        "usual": c.get("usual"),            # {lang: words}: when buying usually runs, while this season's dates aren't out
        "last_season": c.get("last_season"), "last_season_url": c.get("last_season_url"),
        "source": c["source"], "source_url": c["source_url"], "checked_on": checked,
        "verify": bool(c.get("verify")),
    }
    if out["buying"] == "centres":
        out.update(allowance_rs_per_qtl=c.get("allowance_rs_per_qtl", 0), allowance_source=c.get("allowance_source"),
                   quality=c.get("quality"), centres=cfg.get("up_centres"))
    elif out["buying"] == "pss":
        out.update(pss=cfg.get("pss"), pulses_full=bool(c.get("pulses_full")))
    elif out["buying"] == "cci":
        out.update(cci=cfg.get("cci"))
    return out


def _window_for(windows: list[dict], district: str | None, on: date) -> dict | None:
    """The purchase window for the farmer's district (by division or district name). Without a district (a state-wide
    summary): the window open on that day, else the first. A district no window lists gets none, never a guess."""
    if not windows:
        return None
    if district:
        div = division(district)
        return next((w for w in windows if div in w.get("divisions", [])
                     or any(same_district(district, x) for x in w.get("districts", []))), None)
    return next((w for w in windows if w["start"] <= on <= w["end"]), windows[0])


@lru_cache(maxsize=1)
def _centres() -> dict[str, list[dict]]:
    """UP's purchase centres by crop (collectors/centres.py, from the state's public eproc report)."""
    path = settings.data_dir / "purchase_centres.csv.gz"
    out: dict[str, list[dict]] = {}
    if path.exists():
        with gzip.open(path, "rt", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                out.setdefault(r["crop"], []).append({**r, "lat": float(r["lat"]), "lon": float(r["lon"])})
    return out


def nearest_centre(crop: str, lat: float, lon: float) -> dict | None:
    """The purchase centre for this crop nearest the farmer, with road km estimated as straight line x ROAD_FACTOR
    (centres have no cached road distances). None when the list has none within CENTRE_MAX_KM."""
    best = min(_centres().get(crop, []), key=lambda c: haversine_km(lat, lon, c["lat"], c["lon"]), default=None)
    if best is None or (straight := haversine_km(lat, lon, best["lat"], best["lon"])) > CENTRE_MAX_KM:
        return None
    return {**best, "road_km": straight * ROAD_FACTOR}
