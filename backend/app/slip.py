"""Mandi sale slip check: the farmer photographs the slip (parchi) after selling.

A vision model (Groq's Qwen, free tier) copies the printed figures into fixed fields; it never calculates. The farmer
sees the figures and can correct them; then code does every sum: weight x rate against the slip's total, total minus
deductions against the amount paid, each deduction against the rates we assume, and the rate against what that mandi
reported for the crop that day (and MSP while government buying is open). The photo is not stored, and no name or
phone number is read off it.
"""
import base64
import json
import logging
import re
import time
from datetime import date, timedelta
from statistics import median

import httpx
import psycopg

from . import brief, crops, pg
from .collectors.http import make_client, redact, request_with_retry
from .config import settings
from .engine import msp, rules
from .language import compose
from .language.rules_parser import _plain

log = logging.getLogger(__name__)
last_error: str | None = None

MONEY = ("gross_rs", "commission_rs", "labour_rs", "weighing_rs", "mandi_fee_rs", "other_rs", "net_rs")
NUMBERS = ("weight_qtl", "rate_rs_per_qtl", *MONEY)
TEXTS = ("crop_text", "mandi_text", "date_text")
FIELDS = NUMBERS + TEXTS
SCHEMA = {"type": "object", "additionalProperties": False, "required": list(FIELDS),
          "properties": {**{k: {"type": ["number", "null"]} for k in NUMBERS},
                         **{k: {"type": ["string", "null"]} for k in TEXTS}}}
PROMPT = """This is a photo of a sale slip (बिक्री पर्ची / parchi / J-form) from a mandi in Uttar Pradesh. Copy what is \
printed on it into the fields; null for anything not on the slip. Never calculate, round or guess a figure. \
weight_qtl = तौल / वज़न in quintals (convert only if printed in kg: kg / 100); rate_rs_per_qtl = दर / भाव per quintal; \
gross_rs = कुल / कुल राशि; commission_rs = आढ़त / कमीशन (the rupee amount, not the %); labour_rs = पल्लेदारी / हम्माली / \
मज़दूरी; weighing_rs = तौलाई; mandi_fee_rs = मंडी शुल्क / मंडी फ़ीस; other_rs = any other deduction, added up only if \
several are printed; net_rs = शुद्ध भुगतान / देय राशि / net. crop_text = the crop as written; mandi_text = the mandi or \
committee name as written; date_text = the date as written. Do not copy any person's name or phone number."""
SUMS_TOLERANCE = 10          # rupees: slips round each line


def read(image: bytes, mime: str) -> dict | None:
    """The slip's printed figures, or None (no key, an error, or nothing readable)."""
    global last_error
    if not settings.llm_api_key:
        return None
    body = {"model": settings.vision_model, "temperature": 0,
            "messages": [{"role": "user", "content": [
                {"type": "text", "text": PROMPT},
                {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{base64.b64encode(image).decode()}"}}]}],
            "response_format": {"type": "json_schema", "json_schema": {"name": "slip", "schema": SCHEMA, "strict": True}}}
    try:
        with make_client(30) as c:
            r = request_with_retry(c, "POST", settings.llm_base_url.rstrip("/") + "/chat/completions", json=body,
                                   max_retries=1, sleep=lambda s: time.sleep(min(s, 2)),
                                   headers={"Authorization": f"Bearer {settings.llm_api_key}"})
    except httpx.HTTPError as e:
        last_error = f"unreachable: {type(e).__name__}"
        return None
    if r.status_code >= 400:
        last_error = f"HTTP {r.status_code}: " + " ".join(redact(r.text[:300]).split())
        log.warning("slip reading failed: %s", last_error)
        return None
    try:
        got = json.loads(r.json()["choices"][0]["message"]["content"])
    except (KeyError, IndexError, TypeError, json.JSONDecodeError):
        last_error = "unreadable reply"
        return None
    last_error = None
    return clean(got)


def clean(fields: dict) -> dict:
    """Only our fields; numbers as positive numbers or None, texts as short strings or None."""
    out = {}
    for k in NUMBERS:
        v = fields.get(k)
        out[k] = float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and 0 < v < 1e8 else None
    for k in TEXTS:
        v = fields.get(k)
        out[k] = v.strip()[:80] if isinstance(v, str) and v.strip() else None
    return out


def find_mandi(con, text: str | None) -> dict | None:
    """The mandi a slip names ("कृषि उत्पादन मंडी समिति, बाराबंकी"): the longest of our names, Hindi or English, in it."""
    if not text:
        return None
    t = _plain(text.lower())
    best, size = None, 0
    for r in con.execute("SELECT name, district FROM mandis"):
        for n in (compose.mandi_name(r["name"], "hi"), compose.mandi_name(r["name"], "en").lower()):
            n = _plain(n)
            if len(n) > max(size, 2) and re.search(rf"(?<!\w){re.escape(n)}(?!\w)", t):
                best, size = dict(r), len(n)
    return best


def sale_date(text: str | None) -> date | None:
    m = re.search(r"(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})", text or "")
    if not m:
        return None
    d, mo, y = (int(x) for x in m.groups())
    try:
        return date(y + 2000 if y < 100 else y, mo, d)
    except ValueError:
        return None


def market_price(con, market: str, crop: str, on: date) -> dict | None:
    """What the mandi reported for the crop on the sale day or up to 3 days before: the median of the latest day."""
    names = crops.commodities(crop)
    extra, labels = crops.label_filter(crop)
    rows = con.execute(f"SELECT date, modal_price FROM prices WHERE market = ? AND commodity IN "
                       f"({','.join('?' * len(names))}) AND date BETWEEN ? AND ? AND modal_price > 0{extra} "
                       f"ORDER BY date DESC", [market, *names, (on - timedelta(days=3)).isoformat(), on.isoformat(),
                                               *labels]).fetchall()
    if not rows:
        return None
    day = rows[0]["date"]
    return {"date": day, "price": round(median(r["modal_price"] for r in rows if r["date"] == day))}


def check(con, f: dict) -> list[dict]:
    """Every sum on the slip, worked out by code. ok: True (adds up / in line), False (look into it), None (for
    information). Figures in rupees; the sentences are written by the page in its language."""
    out = []
    w, rate = f.get("weight_qtl"), f.get("rate_rs_per_qtl")
    if not (w and rate):
        return [{"key": "missing", "ok": None}]
    calc = round(w * rate)
    gross = f.get("gross_rs") or calc
    if f.get("gross_rs"):
        diff = round(f["gross_rs"] - calc)
        out.append({"key": "gross", "ok": abs(diff) < SUMS_TOLERANCE, "calc": calc, "printed": round(f["gross_rs"]),
                    "diff": diff})
    cuts = {k: f[k] for k in MONEY[1:-1] if f.get(k)}
    if f.get("net_rs"):
        net = round(gross - sum(cuts.values()))
        diff = round(f["net_rs"] - net)
        out.append({"key": "net", "ok": abs(diff) < SUMS_TOLERANCE, "calc": net, "printed": round(f["net_rs"]),
                    "deductions": round(sum(cuts.values())), "diff": diff})
    usual = rules.load("costs")["charges"]          # placeholders until the team's quotes: the page says so
    if "commission_rs" in cuts:
        pct = round(100 * cuts["commission_rs"] / gross, 2)
        out.append({"key": "commission", "ok": pct <= usual["commission_pct"] + 0.5, "pct": pct,
                    "usual_pct": usual["commission_pct"], "assumed": usual["assumption"]})
    for key, rule in (("labour_rs", "hammali_rs_per_qtl"), ("weighing_rs", "weighing_rs_per_qtl")):
        if key in cuts:
            per = round(cuts[key] / w, 1)
            out.append({"key": key.removesuffix("_rs"), "ok": per <= usual[rule] * 1.25, "per_qtl": per,
                        "usual_per_qtl": usual[rule], "assumed": usual["assumption"]})
    if "mandi_fee_rs" in cuts:
        out.append({"key": "mandi_fee", "ok": None, "amount": round(cuts["mandi_fee_rs"])})
    crop = crops.find_crop((f.get("crop_text") or "").lower())
    mandi, on = find_mandi(con, f.get("mandi_text")), sale_date(f.get("date_text"))
    if crop and mandi and on:
        if seen := market_price(con, mandi["name"], crop, on):
            out.append({"key": "market", "ok": rate >= 0.9 * seen["price"], "mandi": mandi["name"],
                        "mandi_hi": compose.mandi_name(mandi["name"], "hi"), "crop": crop, "date": seen["date"],
                        "price": seen["price"], "rate": round(rate), "gap": round(seen["price"] - rate)})
        st = msp.msp_status(crop, on, district=mandi["district"])
        if st.get("has_msp") and st.get("procurement_open") and rate < st["msp_rs_per_qtl"]:
            out.append({"key": "msp", "ok": False, "msp": st["msp_rs_per_qtl"], "rate": round(rate),
                        "helpline": rules.load("msp")["up_centres"]["helpline"]})
    return out


def complaint(con, f: dict, checks: list[dict]) -> dict | None:
    """The complaint a failed check supports, picked by code: a charge above the usual rate, or less paid than the
    slip's own sums give, is an extra deduction (mandi_fee); a total below weight x rate is "other". A low rate or one
    under MSP is not a complaint (selling below MSP at a mandi breaks no rule): those checks already say what to do.
    None when nothing went against the farmer. Where: the mandi on the slip, with its district."""
    failed = {c["key"]: c for c in checks if c["ok"] is False}
    because = [k for k in ("commission", "labour", "weighing") if k in failed]
    because += ["net"] if failed.get("net", {}).get("diff", 0) < 0 else []
    problem = "mandi_fee" if because else None
    if failed.get("gross", {}).get("diff", 0) < 0:
        because.append("gross")
        problem = problem or "other"
    if not problem:
        return None
    m = find_mandi(con, f.get("mandi_text"))
    return {"problem": problem, "place": "mandi", "district": m["district"] if m else None, "because": because}


def sale(con, f: dict) -> dict | None:
    """The sale as My Mandi records it, read off the checked slip by code: the crop (our catalogue's key), the mandi
    (our name for it), the date, quantity, rate and the amount paid. None without weight and rate."""
    if not (f.get("weight_qtl") and f.get("rate_rs_per_qtl")):
        return None
    m, on = find_mandi(con, f.get("mandi_text")), sale_date(f.get("date_text"))
    return {"crop": crops.find_crop((f.get("crop_text") or "").lower()), "mandi": m["name"] if m else f.get("mandi_text"),
            "date": on.isoformat() if on else None, "qty": f["weight_qtl"], "rate": f["rate_rs_per_qtl"],
            "paid": f.get("net_rs")}


CHARGES = ("commission", "labour", "weighing", "net", "gross")    # failed checks that mean money taken off the farmer


def report(con, f: dict, checks: list[dict]) -> dict | None:
    """What the officials' count keeps of a checked slip the farmer chose to share, picked by code: the mandi (our name)
    and its district, the crop, the sale date, each charge as a rate (% or Rs/qtl), how far the rate sat below the
    mandi's own report, and which checks went against the farmer. Never the photo, a name, a phone, the weight or an
    amount. None without weight and rate, or when the mandi isn't one we know (the count is by mandi)."""
    m = find_mandi(con, f.get("mandi_text"))
    if not m or not (f.get("weight_qtl") and f.get("rate_rs_per_qtl")):
        return None
    by = {c["key"]: c for c in checks}
    on = sale_date(f.get("date_text"))
    return {"mandi": m["name"], "district": m["district"], "crop": crops.find_crop((f.get("crop_text") or "").lower()),
            "sale_day": on.isoformat() if on else None, "commission_pct": by.get("commission", {}).get("pct"),
            "labour_per_qtl": by.get("labour", {}).get("per_qtl"), "weighing_per_qtl": by.get("weighing", {}).get("per_qtl"),
            "rate_gap_rs": by.get("market", {}).get("gap"), "flags": [c["key"] for c in checks if against(c)]}


def against(c: dict) -> bool:
    """A failed check that went against the farmer. A slip whose total or payment is above our sums (a fee the buyer
    paid, say) failed the check but took nothing off the farmer, as complaint() also reads it."""
    return c["ok"] is False and not (c["key"] in ("net", "gross") and c.get("diff", 0) >= 0)


def share(r: dict, today: date) -> bool:
    """Count one shared slip, tried twice (the first connection after Neon's idle sleep can time out)."""
    if not pg.enabled():
        return False
    for attempt in (1, 2):
        try:
            with pg.connect() as con:
                con.execute("INSERT INTO slip_reports (day, sale_day, mandi, district, crop, commission_pct, labour_per_qtl, "
                            "weighing_per_qtl, rate_gap_rs, flags) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                            (today, r["sale_day"], r["mandi"], r["district"], r["crop"], r["commission_pct"],
                             r["labour_per_qtl"], r["weighing_per_qtl"], r["rate_gap_rs"], r["flags"]))
            return True
        except psycopg.Error as e:
            log.warning("slip report not saved (try %d): %s", attempt, type(e).__name__)
    return False


def charges(got: list[tuple], usual: dict) -> dict:
    """The dashboard's view of shared slips: what farmers paid against the charges we assume (median and count), and
    each mandi with how many of its slips took money off the farmer, worst first. Farmer-shared, not verified."""
    def med(xs):
        xs = [x for x in xs if x is not None]
        return {"median": round(median(xs), 2) if xs else None, "n": len(xs)}
    paid = {"commission_pct": ("commission_pct", 3), "labour_per_qtl": ("hammali_rs_per_qtl", 4),
            "weighing_per_qtl": ("weighing_rs_per_qtl", 5)}
    overall = {k: {**med(r[i] for r in got), "usual": usual[u]} for k, (u, i) in paid.items()}
    mandis = {}
    for r in got:
        m = mandis.setdefault(r[0], {"mandi": r[0], "district": r[1], "rows": []})
        m["rows"].append(r)
    out = []
    for m in mandis.values():
        rs = m.pop("rows")
        flags = [f for r in rs for f in r[7]]
        out.append({**m, "mandi_hi": compose.mandi_name(m["mandi"], "hi"),
                    "district_hi": brief.district_name(m["district"], "hi") if m["district"] else None,
                    "n": len(rs), "charged_more": sum(any(f in CHARGES for f in r[7]) for r in rs),
                    "below_report": sum("market" in r[7] for r in rs),
                    "flags": {k: flags.count(k) for k in (*CHARGES, "market", "msp") if k in flags},
                    **{k: med(r[i] for r in rs)["median"] for k, (_, i) in paid.items()}})
    out.sort(key=lambda m: (-m["charged_more"], -m["below_report"], -m["n"], m["mandi"]))
    return {"total": len(got), "overall": overall, "assumed": usual["assumption"], "source": usual["source"],
            "mandis": out}


def charges_summary(today: date, days: int = 30) -> dict | None:
    if not pg.enabled():
        return None
    since = today - timedelta(days=days - 1)
    with pg.connect() as con:
        got = con.execute("SELECT mandi, district, crop, commission_pct, labour_per_qtl, weighing_per_qtl, rate_gap_rs, "
                          "flags FROM slip_reports WHERE day >= %s", (since,)).fetchall()
    return {"since": since.isoformat(), "today": today.isoformat(), **charges(got, rules.load("costs")["charges"])}
