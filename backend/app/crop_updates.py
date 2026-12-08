"""A compact, source-dated digest for explicitly followed crops. Read-only and model-free."""
from contextlib import closing
from datetime import date, timedelta

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from . import crops, db
from .engine import lookup, msp
from .engine.decide import today_ist
from .engine.places import same_district
from .language import compose

router = APIRouter()


class CropWatch(BaseModel):
    crop: str = Field(max_length=50)
    district: str = Field(default="", max_length=80)
    variety: str = Field(default="", max_length=80)
    market: str = Field(default="", max_length=120)
    feed_variety: str = Field(default="", max_length=100)
    grade: str = Field(default="", max_length=100)


def digest(con, watch: CropWatch, on: date) -> dict:
    if watch.crop not in crops.keys() or (watch.variety and watch.variety not in crops.varieties(watch.crop)):
        raise HTTPException(422, "Unknown crop or variety")
    names = crops.commodities(watch.crop)
    labels = crops.variety_labels(watch.crop, watch.variety)
    where, params = crops.label_filter(watch.crop)
    if watch.market:
        where += " AND market = ? AND variety = ? AND grade = ?"
        params += [watch.market, watch.feed_variety, watch.grade]
    # Keep a longer comparison window, but only surface a current report for the last seven days.
    rows = con.execute(f"""SELECT market, district, commodity, variety, grade, date, modal_price
        FROM prices WHERE commodity IN ({','.join('?' for _ in names)}) AND source='datagov'
        AND modal_price > 0 AND date BETWEEN ? AND ? {where}
        ORDER BY date DESC, market, commodity, variety, grade""",
        [*names, str(on - timedelta(days=30)), str(on), *params])
    previous = None
    cutoff = str(on - timedelta(days=7))
    latest = None
    markets = set()
    for row in rows:
        if watch.district and not same_district(watch.district, row["district"]):
            continue
        if watch.variety and row["variety"] not in labels:
            continue
        key = (row["market"], row["commodity"], row["variety"], row["grade"])
        if row["date"] >= cutoff:
            markets.add(row["market"])
            if latest is None:
                latest = dict(row)
        if (latest and previous is None and row["date"] < latest["date"]
                and key == tuple(latest[k] for k in ("market", "commodity", "variety", "grade"))):
            previous = {"date": row["date"], "price": row["modal_price"]}
    rule = msp.msp_status(watch.crop, on, watch.variety or None, watch.district or None)
    if latest:   # the engine's slip test (UP's latest prices for the same class): a slip never reaches an alert
        slip = lookup.class_slips(rule.get("has_msp", False), lookup.latest_prices(con, watch.crop, on))
        latest["unusual"] = slip(lookup.price_class(latest["variety"], latest["grade"]), latest["modal_price"])
        latest["name_hi"] = compose.mandi_name(latest["market"], "hi")
    return {"crop": watch.crop, "district": watch.district, "today": str(on), "report": latest,
            "market_count": len(markets), "previous": previous,
            "procurement": {k: rule.get(k) for k in
                ("status", "buying", "season", "has_msp", "window", "checked_on", "msp_rs_per_qtl", "source_url")}}


@router.post("/api/crop-updates")
def crop_updates(watches: list[CropWatch], response: Response):
    if len(watches) > 30:
        raise HTTPException(422, "At most 30 crop watches per request")
    response.headers["Cache-Control"] = "no-store"
    with closing(db.connect()) as con:
        on = today_ist()
        return [digest(con, watch, on) for watch in watches]
