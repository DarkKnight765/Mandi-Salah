"""Latest price per mandi for a crop, from what the collectors stored.

Not every mandi reports every day (26 Nov 2026: 22 of UP's mandis reported potato), so we take each mandi's most
recent day within a window instead of demanding today's price.
"""
from datetime import date, timedelta
from statistics import median

WINDOW_DAYS = 7

# our crop -> commodity names as stored (data.gov.in spelling first, then CEDA's)
COMMODITY_NAMES = {
    "potato": ["Potato"],
    "paddy": ["Paddy(Common)", "Paddy"],
    "paddy:grade_a": ["Paddy(Fine/Superfine/Grade A)"],
    "wheat": ["Wheat"],
    "mustard": ["Mustard"],
    "onion": ["Onion"],
}


def commodity_names(crop: str, variety: str | None = None) -> list[str]:
    return COMMODITY_NAMES.get(f"{crop}:{variety}") or COMMODITY_NAMES[crop]


def latest_prices(con, crop: str, variety: str | None, on: date, window_days: int = WINDOW_DAYS) -> list[dict]:
    """One row per mandi: its latest day in [on - window, on], the median modal price across that day's
    variety/grade rows, and the mandi's coordinates. Mandis without coordinates are skipped."""
    names = commodity_names(crop, variety)
    rows = con.execute(
        f"""SELECT p.market, p.date, p.modal_price, p.variety, p.grade, p.source,
                   m.district, m.lat, m.lon, m.geocode_source
            FROM prices p JOIN mandis m ON m.name = p.market
            WHERE p.commodity IN ({','.join('?' * len(names))}) AND p.date BETWEEN ? AND ?
              AND p.modal_price > 0 AND m.lat IS NOT NULL""",
        [*names, (on - timedelta(days=window_days)).isoformat(), on.isoformat()]).fetchall()
    latest: dict[str, str] = {}
    for r in rows:
        latest[r["market"]] = max(latest.get(r["market"], ""), r["date"])
    out: dict[str, dict] = {}
    for r in rows:
        if r["date"] != latest[r["market"]]:
            continue
        o = out.setdefault(r["market"], {
            "market": r["market"], "date": r["date"], "district": r["district"], "lat": r["lat"], "lon": r["lon"],
            "geocode_source": r["geocode_source"], "source": r["source"], "_prices": [], "_classes": {}})
        o["_prices"].append(r["modal_price"])
        o["_classes"].setdefault(price_class(r["variety"], r["grade"]), []).append(r["modal_price"])
        if r["source"] == "datagov":  # prefer the live feed's label when both sources have the day
            o["source"] = "datagov"
    for o in out.values():
        o["modal_price"] = median(o.pop("_prices"))
        # the same commodity can carry very different varieties (Basmati is filed under "Paddy(Common)"), so callers
        # compare mandis on one variety-and-grade class, never on a mix
        cl = o.pop("_classes")
        o["classes"] = {k: median(v) for k, v in cl.items()}
        o["class_rows"] = {k: len(v) for k, v in cl.items()}
    return list(out.values())


def price_class(variety: str | None, grade: str | None) -> str:
    """'Common|FAQ'. CEDA rows carry no variety, so they all share the class '|'."""
    return f"{variety or ''}|{grade or ''}"


def class_label(cls: str) -> str:
    return " ".join(x for x in cls.split("|") if x)
