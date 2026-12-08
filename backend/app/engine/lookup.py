"""Latest price per mandi for a crop, from what the collectors stored.

Not every mandi reports every day (26 Nov 2026: 22 of UP's mandis reported potato), so we take each mandi's most
recent day within a window instead of demanding today's price.
"""
from datetime import date, timedelta
from statistics import median

from .. import crops

WINDOW_DAYS = 7
SLIP = 2.0        # over twice, or under half, the UP-wide median of the same class: an entry slip (MSP crops only)
MIN_UP = 5        # mandis reporting that class across UP, for its median to mean anything


def slip_test(has_msp: bool, up_prices: list[float]):
    """-> price -> True for a likely entry slip, judged against the UP-wide median for the same variety and grade.
    A crop with an MSP sells at much the same price across UP (over a year of data.gov.in prices, 0.1% of wheat and
    5% of mustard sat 40% off the UP median), so this catches slips even when the neighbours carry slips too, which
    a nearby median can't (mustard near Lucknow, Dec 2026: three of five mandis at Rs 15,000-18,000 while UP's median
    was about Rs 8,000). Never for potato or onion: their prices differ by region (east UP potato at twice the west's)."""
    if not has_msp or len(up_prices) < MIN_UP:
        return lambda price: False
    mid = median(up_prices)
    return lambda price: not mid / SLIP <= price <= mid * SLIP


def class_slips(has_msp: bool, prices: list[dict]):
    """-> (class, price) -> True for a likely entry slip: slip_test per variety-and-grade class, against the latest
    price of every mandi in UP that reports that class (`prices` as latest_prices gives them)."""
    tests = {}

    def slip(cls: str, price: float) -> bool:
        if cls not in tests:
            tests[cls] = slip_test(has_msp, [p["classes"][cls] for p in prices if cls in p["classes"]])
        return tests[cls](price)
    return slip


def commodity_names(crop: str) -> list[str]:
    """The crop's commodity names as stored (data.gov.in spelling, and CEDA's for history): data/crops.yaml."""
    return crops.commodities(crop)


def latest_prices(con, crop: str, on: date, window_days: int = WINDOW_DAYS) -> list[dict]:
    """One row per mandi: its latest day in [on - window, on], the median modal price across that day's
    variety/grade rows, and the mandi's coordinates. Mandis without coordinates are skipped. Only the crop's own
    rows count (basmati filed under "Paddy(Common)" is basmati, not common paddy)."""
    names = commodity_names(crop)
    only, labels = crops.label_filter(crop, "p.variety")
    rows = con.execute(
        f"""SELECT p.market, p.date, p.modal_price, p.variety, p.grade, p.source,
                   m.district, m.lat, m.lon, m.geocode_source
            FROM prices p JOIN mandis m ON m.name = p.market
            WHERE p.commodity IN ({','.join('?' * len(names))}) AND p.date BETWEEN ? AND ?
              AND p.modal_price > 0 AND m.lat IS NOT NULL{only}""",
        [*names, (on - timedelta(days=window_days)).isoformat(), on.isoformat(), *labels]).fetchall()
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
