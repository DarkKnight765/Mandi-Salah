"""A draft notice to a district officer about one sale the dashboard flags: below MSP while government buying is open,
or far below nearby mandis the same day.

Code fills a fixed letter from the dashboard's own row (and names the purchase centre nearest the mandi). An LLM may
polish the body paragraph only, under the number guard and the meaning check used for the brief; the address,
subject, source and signature stay as written. The officer edits, copies or prints it: nothing is sent from here.
"""
from datetime import date

from . import brief, crops, dashboard
from .engine import msp
from .language import compose, llm, meaning
from .language.numbers import format_inr

SYSTEM = """You polish one paragraph of an official letter from Uttar Pradesh's agriculture department to a district \
officer, in {language}. Make it formal, clear and brief. Keep every fact, its order and the request at the end. Keep \
every placeholder in curly braces exactly as written, each one exactly once. Never write any digit or number \
yourself, and add no names, places, dates, causes or demands of your own. Return only the paragraph."""

T = {
    "hi": {
        "to": "सेवा में,\nज़िला कृषि अधिकारी,\n{district}",
        "subject_below": "विषय: {mandi} मंडी में {date} को {Crop} MSP से नीचे बिकने के संबंध में",
        "subject_low": "विषय: {mandi} मंडी में {date} को {crop} के असामान्य रूप से कम भाव के संबंध में",
        "greet": "महोदय,",
        "below": "data.gov.in पर एगमार्कनेट के आँकड़ों के अनुसार {date} को {district} ज़िले की {mandi} मंडी में {crop_v} का "
                 "मॉडल भाव {price_rs} प्रति क्विंटल रहा, जो MSP {msp_rs} से {gap_rs} ({pct} प्रतिशत) कम है, जबकि "
                 "सरकारी ख़रीद {until} तक चालू है।",
        "centre": "मंडी से सबसे नज़दीकी सरकारी क्रय केंद्र {centre} है, लगभग {centre_road} किलोमीटर।",
        "ask_below": "कृपया जाँच करें कि वहाँ के किसानों को क्रय केंद्र की जानकारी है या नहीं और केंद्र पर ख़रीद हो रही है या "
                     "नहीं, और की गई कार्रवाई से अवगत कराएँ।",
        "low": "data.gov.in पर एगमार्कनेट के आँकड़ों के अनुसार {date} को {district} ज़िले की {mandi} मंडी में {crop_v} का "
               "मॉडल भाव {price_rs} प्रति क्विंटल रहा, जो उसी दिन {near_km} किलोमीटर के भीतर की {peers} मंडियों के "
               "मध्य भाव {nearby_rs} से {gap_rs} ({pct} प्रतिशत) कम है।",
        "ask_low": "कृपया जाँच करें कि यह मजबूरी में की गई बिक्री है या आँकड़ा दर्ज करने की गलती, और की गई कार्रवाई से "
                   "अवगत कराएँ।",
        "source": "स्रोत: एगमार्कनेट, data.gov.in ({today} तक के आँकड़े)। मसौदा मंडी सलाह से तैयार।",
        "sign": "भवदीय,\n\n(नाम, पद)",
    },
    "en": {
        "to": "To\nThe District Agriculture Officer,\n{district}",
        "subject_below": "Subject: {Crop} sold below MSP at {mandi} mandi on {date}",
        "subject_low": "Subject: Unusually low {crop} price at {mandi} mandi on {date}",
        "greet": "Sir/Madam,",
        "below": "Agmarknet data on data.gov.in show that on {date} the modal price of {crop_v} at {mandi} mandi, "
                 "{district} district, was {price_rs} a quintal: {gap_rs} ({pct}%) below the MSP of {msp_rs}, while "
                 "government buying is open until {until}.",
        "centre": "The government purchase centre nearest the mandi is {centre}, about {centre_road} km away.",
        "ask_below": "Please check whether farmers there know of the purchase centre and whether it is buying, and "
                     "report the action taken.",
        "low": "Agmarknet data on data.gov.in show that on {date} the modal price of {crop_v} at {mandi} mandi, "
               "{district} district, was {price_rs} a quintal: {gap_rs} ({pct}%) below the median of {peers} mandis "
               "within {near_km} km the same day ({nearby_rs}).",
        "ask_low": "Please check whether this was a distress sale or a data-entry error, and report the action taken.",
        "source": "Source: Agmarknet via data.gov.in (data up to {today}). Draft prepared with Mandi Salah.",
        "sign": "Yours faithfully,\n\n(Name, designation)",
    },
}
LANGS = brief.LANGS


def find(con, today: date, crop: str, kind: str, market: str, day: date, variety: str | None) -> dict | None:
    """The dashboard's own row for this sale, if it is still flagged (within the last 31 days)."""
    days = (today - day).days + 1
    if kind not in ("below", "low") or not 1 <= days <= 31:
        return None
    d = dashboard.build(con, today, days, crop)
    rows = d["below_msp"] if kind == "below" else d["low"]
    return next((r for r in rows if r["market"] == market and r["date"] == day.isoformat()
                 and (r["variety"] or "") == (variety or "")), None)


def values(con, r: dict, crop: str, kind: str, today: date, lang: str) -> dict:
    name = crops.name(crop, lang)
    name = name.lower() if lang == "en" else name
    rs = lambda x: f"₹{format_inr(round(x))}"
    v = {"district": brief.district_name(r["district"], lang), "mandi": compose.mandi_name(r["market"], lang),
         "date": compose.date_text(date.fromisoformat(r["date"]), lang), "crop": name, "Crop": name[:1].upper() + name[1:],
         "crop_v": f"{name} ({r['variety']})" if r["variety"] and r["variety"] != "Other" else name,
         "price_rs": rs(r["modal_price"]), "gap_rs": rs(r["gap"]), "pct": str(r["pct_below"]),
         "today": compose.date_text(today, lang)}
    if kind == "below":
        v.update(msp_rs=rs(r["msp"]), until=compose.date_text(date.fromisoformat(r["buying_until"]), lang))
        spot = con.execute("SELECT lat, lon FROM mandis WHERE name = ?", (r["market"],)).fetchone()
        centre = spot and spot["lat"] is not None and msp.nearest_centre(crop, spot["lat"], spot["lon"])
        if centre:
            where = centre["name"].strip(" ।.")             # the state's list ends some names with a danda
            place = centre["place"] or centre["block"]
            v.update(centre=where if not place or place in where else f"{where} ({place})",
                     centre_road=str(max(1, round(centre["road_km"]))))
    else:
        v.update(nearby_rs=rs(r["nearby_median"]), peers=str(r["peers"]), near_km=str(dashboard.NEAR_KM))
    return v


def write(con, r: dict, crop: str, kind: str, today: date, lang: str, rephrase=None, check=meaning.kept) -> dict:
    """{text, by}: the whole letter; its body reworded only when the rewording keeps every figure on its own fact."""
    t, v = T[lang], values(con, r, crop, kind, today, lang)
    raw = " ".join(t[k] for k in (kind, "centre" if "centre" in v else None, f"ask_{kind}") if k)
    body, by = compose.fill(raw, v, lang), "rules"
    if rephrase and (candidate := rephrase(raw)) and compose.rephrase_is_safe(raw, candidate):
        reworded = compose.fill(candidate, v, lang)
        if check(body, reworded):
            body, by = reworded, llm.model_name()
    parts = [t["to"], t[f"subject_{kind}"], t["greet"]]
    head = "\n\n".join(compose.fill(p, v, lang) for p in parts)
    tail = "\n\n".join(compose.fill(t[k], v, lang) for k in ("source", "sign"))
    return {"text": f"{head}\n\n{body}\n\n{tail}", "by": by, "district": r["district"]}


def get(con, today: date, crop: str, kind: str, market: str, day: date, variety: str | None, lang: str) -> dict | None:
    r = find(con, today, crop, kind, market, day, variety)
    if r is None:
        return None
    rephrase = (lambda raw: llm.text(SYSTEM.format(language=LANGS[lang]), raw)) if llm.client() else None
    return write(con, r, crop, kind, today, lang, rephrase)
