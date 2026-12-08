"""Rule-based discovery for a farmer's intended sale date. Reads the same procurement rules as selling advice."""
from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from . import crops, schemes
from .brief import district_name
from .engine.decide import today_ist
from .engine.msp import msp_status
from .engine.places import DIVISIONS, division

router = APIRouter(prefix="/api/schemes")
NATIONAL_REVIEW = "2026-12-08"
PM_KISAN = "https://pmkisan.gov.in/"
PM_KISAN_RULES = "https://pmkisan.gov.in/Documents/RevisedPM-KISANOperationalGuidelines%28English%29.pdf"
PMFBY = "https://pmfby.gov.in/"


class FarmProfile(BaseModel):
    crop: str = Field(max_length=80)
    district: str = Field(default="", max_length=80)
    variety: str | None = Field(default=None, max_length=100)
    sale_date: date | None = None
    need: Literal["all", "selling", "storage", "loss", "income"] = "all"
    language: Literal["en", "hi"] = "en"
    land: Literal["unknown", "family_owned", "tenant_only"] = "unknown"
    registration: Literal["unknown", "yes", "no"] = "unknown"
    insured: Literal["unknown", "yes", "no"] = "unknown"


@router.get("/districts")
def districts():
    names = sorted({d for names in DIVISIONS.values() for d in names})
    return [{"en": name, "hi": district_name(name, "hi")} for name in names]


def validate(crop, district):
    if crop not in crops.keys():
        raise HTTPException(422, "Unknown crop")
    if district and not division(district):
        raise HTTPException(422, "Choose a listed Uttar Pradesh district")


@router.get("/procurement")
def procurement(crop: str = Query(max_length=80), district: str = Query("", max_length=80),
                sale_date: date | None = None, variety: str | None = Query(None, max_length=100)):
    validate(crop, district)
    return msp_status(crop, sale_date or today_ist(), variety, district)


@router.post("/discover")
def discover(profile: FarmProfile):
    validate(profile.crop, profile.district)
    on = profile.sale_date or today_ist()
    msp = msp_status(profile.crop, on, profile.variety, profile.district)
    hi = profile.language == "hi"
    def tr(en, hindi):
        return hindi if hi else en
    crop = crops.name(profile.crop, profile.language)
    local = district_name(profile.district, profile.language) if profile.district else tr("your district", "आपका ज़िला")
    cards = []
    questions = []

    def add(key, title, reason, check, action, url, source, reviewed, *, documents=None, season=None, window=None, status="possible"):
        cards.append(dict(id=key, title=title, reason=reason, check=check, action=action, url=url,
                          source=source, reviewed=reviewed, documents=documents, season=season, window=window, status=status))

    if profile.need in ("all", "selling") and msp.get("buying") == "centres":
        centres = msp["centres"]
        window = msp.get("window") or {}
        status = msp["status"]
        needs_registration = status in ("open", "upcoming", "no_dates", "by_district")
        if needs_registration:
            questions.append("registration")
        confirmed = profile.registration == "yes"
        if status == "over":
            check = tr("The recorded buying window has ended. Check the next season with the district office.", "दर्ज ख़रीद अवधि समाप्त हो गई है। अगले मौसम की जानकारी ज़िला कार्यालय से लें।")
        elif needs_registration and confirmed:
            check = tr("You marked registration as ready. Confirm your token, variety and quality with the centre.", "आपने पंजीकरण तैयार बताया है। केंद्र से टोकन, किस्म और गुणवत्ता की पुष्टि करें।")
        elif needs_registration and profile.registration == "no":
            check = tr("Check how to register for this season before planning a centre visit.", "केंद्र जाने से पहले इस मौसम की पंजीकरण प्रक्रिया देखें।")
        else:
            check = tr("Confirm the district window, Farmer ID or registration, and quality requirements with the centre.", "केंद्र से ज़िले की अवधि, फ़ार्मर आईडी या पंजीकरण और गुणवत्ता मानदंड की पुष्टि करें।")
        add("up-centre-" + profile.crop, tr("Sell at a government purchase centre", "सरकारी क्रय केंद्र पर बेचें"),
            tr(f"{crop} has a published MSP for {msp['season']}. The buying window is checked for {local}.",
               f"{crop} के लिए {msp['season']} का MSP प्रकाशित है। ख़रीद अवधि का मिलान {local} से किया गया है।"),
            check, tr("Check the UP procurement portal", "यूपी ख़रीद पोर्टल देखें"), centres["portal_url"],
            window.get("source_url") or msp["source_url"], msp["checked_on"],
            documents=centres["needs"][profile.language], season=msp["season"], window=window, status=status)
    elif profile.need in ("all", "selling") and msp.get("buying") == "pss":
        pss = msp["pss"]
        add("pss-" + profile.crop, tr("Price Support Scheme", "मूल्य समर्थन योजना"),
            tr(f"{crop} is covered by the price-support rules.", f"{crop} मूल्य समर्थन नियमों में है।"),
            tr("Check that your crop and district are notified this season and confirm registration, dates and quality at the centre.",
               "इस मौसम के लिए अपनी फ़सल और ज़िले की अधिसूचना, पंजीकरण, तारीख़ें और गुणवत्ता की पुष्टि केंद्र से करें।"),
            tr("Visit the registration portal", "पंजीकरण पोर्टल देखें"), pss["portal_url"], pss["source_url"],
            msp["checked_on"], season=msp["season"], status="no_dates")

    if profile.crop == "potato" and profile.need in ("all", "storage", "selling"):
        passage = next((p for p in schemes.passages() if p["id"] == "potato_schemes"), None)
        if passage:
            add("up-potato-support", tr("Potato price and storage support", "आलू भाव और भंडारण सहायता"),
                tr("A report describes UP support for potato growers facing low prices or storage costs.",
                   "एक रिपोर्ट में कम भाव या भंडारण ख़र्च के लिए यूपी के आलू किसानों की सहायता बताई गई है।"),
                tr("Ask the district horticulture officer for the government order, current window, documents and local terms.",
                   "ज़िला उद्यान अधिकारी से सरकारी आदेश, वर्तमान अवधि, दस्तावेज़ और स्थानीय शर्तें पूछें।"),
                tr("Read the reported announcement", "घोषणा की रिपोर्ट पढ़ें"), passage["url"], passage["url"],
                msp["checked_on"], status="reported")

    if profile.need in ("all", "income"):
        questions.append("land")
        if profile.land != "tenant_only":
            reason = tr("You indicated that your family owns cultivable land.", "आपने बताया है कि आपके परिवार के नाम खेती की ज़मीन है।") if profile.land == "family_owned" else tr(
                "Farmer families with cultivable land in their land records can check income support.", "अपने नाम खेती की ज़मीन वाले किसान परिवार आय सहायता की जाँच कर सकते हैं।")
            add("pm-kisan", "पीएम-किसान" if hi else "PM-KISAN income support", reason,
                tr("Check the family's land records, exclusion conditions and e-KYC status on the official portal.",
                   "सरकारी पोर्टल पर परिवार का भू-अभिलेख, अपात्रता की शर्तें और ई-केवाईसी की स्थिति जाँचें।"),
                tr("Check status or register", "स्थिति जाँचें या पंजीकरण करें"), PM_KISAN, PM_KISAN_RULES, NATIONAL_REVIEW)

    if profile.need in ("all", "loss"):
        questions.append("insured")
        has_cover = profile.insured == "yes"
        check = tr("Use your policy details to report the loss promptly via the portal or 14447. Confirm the applicable reporting time with your insurer.",
                   "पॉलिसी विवरण के साथ पोर्टल या 14447 पर जल्द नुकसान की सूचना दें। लागू समय सीमा बीमाकर्ता से पूछें।") if has_cover else tr(
            "Check coverage for this crop and season with your insurer. For a future crop, check the local notification and enrolment deadline.",
            "बीमाकर्ता से इस फ़सल और मौसम का बीमा जाँचें। अगली फ़सल के लिए स्थानीय अधिसूचना और नामांकन की तारीख़ देखें।")
        add("pmfby", tr("Crop insurance and loss reporting", "फ़सल बीमा और नुकसान की सूचना"),
            tr("PMFBY provides crop insurance in notified areas. Coverage depends on the crop, area and season.",
               "पीएमएफबीवाई अधिसूचित क्षेत्रों में फ़सल बीमा देता है। बीमा फ़सल, क्षेत्र और मौसम पर निर्भर है।"), check,
            tr("Open the crop insurance portal", "फ़सल बीमा पोर्टल खोलें"), PMFBY, PMFBY, NATIONAL_REVIEW,
            documents=tr("Keep your policy or application details available when checking an insured crop.",
                         "बीमित फ़सल की जाँच के लिए पॉलिसी या आवेदन विवरण साथ रखें।"))
    return {"matches": cards, "questions": questions, "sale_date": on, "msp": msp}
