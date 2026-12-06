"""The crop catalogue (data/crops.yaml) and varieties: parsing, like-for-like comparison and what the answer says."""
import re
from datetime import date, timedelta

import pytest

from app import crops, db
from app.engine import decide as decide_mod
from app.engine import rules
from app.language import compose, rules_parser
from app.language.slots import Slots
from app.whatsapp import merge

from test_decide import NEAR, TODAY, con, price, roads  # noqa: F401  (fixtures)

CROP_KEYS = {"en", "hi", "words", "commodities", "only_feed", "varieties"}
VARIETY_KEYS = {"en", "hi", "words", "feed"}


def test_every_crop_and_variety_is_complete_and_has_msp_rules():
    msp = rules.load("msp")["crops"]
    for key, c in crops.all_crops().items():
        assert set(c) <= CROP_KEYS and {"en", "hi", "words", "commodities", "varieties"} <= set(c), key
        assert c["words"] and c["commodities"] and key in msp, key       # every answer can state the MSP status
        for v, d in c["varieties"].items():
            assert set(d) == VARIETY_KEYS and d["words"], (key, v)
    claimed = [label for c in crops.all_crops().values() for label in c.get("only_feed") or []]
    assert len(claimed) == len(set(claimed))                               # a feed label belongs to one crop


def test_shared_commodity_rows_go_to_one_crop():
    assert crops.owner("Paddy(Common)", "Basmati") == "basmati"
    assert crops.owner("Paddy(Common)", "1121") == "basmati"
    assert crops.owner("Paddy(Common)", "Common") == "paddy"
    assert crops.owner("Paddy(Common)", None) == "paddy"
    assert crops.owner("Potato", "Chips") == "potato" and crops.owner("Sugarcane", "Other") is None
    sql, labels = crops.label_filter("paddy")
    assert "NOT IN" in sql and "Basmati" in labels


@pytest.mark.parametrize("said, crop, variety", [
    ("40 quintal chipsona aloo barabanki", "potato", "chipsona"),
    ("pusa 1121 dhan 30 quintal", "basmati", "pusa1121"),
    ("basmati dhan", "basmati", None),
    ("mota dhan 25 kuntal", "paddy", "common"),
    ("महीन धान", "paddy", "grade_a"),
    ("kabuli chana 10 quintal", "gram", "kabuli"),
    ("हरी मिर्च 5 क्विंटल", "green_chilli", None),
    ("sharbati gehun", "wheat", "sharbati"),
])
def test_rules_parser_finds_crop_and_variety(said, crop, variety):
    s = rules_parser.parse(said)
    assert (s.crop, s.variety) == (crop, variety)


def test_a_variety_named_in_a_follow_up_joins_the_crop_already_known():
    potato = Slots(crop="potato", quantity=40, unit="qtl")
    assert merge(potato, rules_parser.parse("chipsona")).variety == "chipsona"
    desi = Slots(crop="potato", variety="desi")
    assert merge(desi, rules_parser.parse("dhan")).variety is None        # a new crop drops the old variety
    assert Slots(crop="sugarcane").crop is None and Slots(crop="potato", variety="pahadi").variety == "pahari"


def test_llm_paddy_with_a_basmati_variety_is_basmati(monkeypatch):
    from app.language import llm, parse
    fake = {"language": "hi", "intent": "advice", "crop": "paddy", "variety": "pusa 1121", "quantity": 30,
            "unit": "qtl", "village": None, "district": "Sitapur", "vehicle": None, "sell_within_days": None}
    monkeypatch.setattr(llm, "structured", lambda *a, **k: fake)
    s = parse.parse_query("pusa 1121 dhan 30 quintal sitapur")
    assert (s.crop, s.variety) == ("basmati", "pusa1121")


def test_named_variety_is_compared_on_its_own_price(con, roads):
    # Near reports Desi (1,200) and ordinary (1,300); Far reports only ordinary. Desi is compared at Near only.
    f = decide_mod.decide(con, Slots(crop="potato", variety="desi", quantity=40, vehicle="tractor_trolley"),
                          today=TODAY, origin=NEAR)
    assert (f["action"], f["best_mandi"], f["variety_found"]) == ("sell_here", "Near APMC", True)
    assert f["compared_variety"]["en"] == "Desi" and f["compared"]["en"] == "Desi · FAQ"
    assert [o["market"] for o in f["options"]] == ["Near APMC"]


def test_variety_nobody_reports_falls_back_to_the_usual_class_and_says_so(con, roads):
    f = decide_mod.decide(con, Slots(crop="potato", variety="chipsona", quantity=40, vehicle="tractor_trolley"),
                          today=TODAY, origin=NEAR)
    assert (f["action"], f["best_mandi"], f["variety_found"]) == ("move", "Far APMC", False)
    assert f["compared_variety"] == {"en": "ordinary", "hi": "सामान्य"}
    text = compose.render(f, "hi")
    assert "variety_missing" in text["parts"] and "चिप्सोना" in text["text"] and "आढ़ती" in text["text"]


def test_no_variety_named_points_to_the_varieties_nearby(con, roads):
    f = decide_mod.decide(con, Slots(crop="potato", quantity=40, vehicle="tractor_trolley"), today=TODAY, origin=NEAR)
    assert f["variety_found"] is None and f["nearby_varieties"] == ["desi"]
    assert "variety_hint" in compose.render(f, "en")["parts"]


def test_variety_sentences_in_every_language_keep_placeholders_and_speak_digits_as_words(con, roads):
    db.upsert_prices(con, [price("Near APMC", "Lucknow", TODAY - timedelta(days=1), 3500, "Paddy(Common)", "1121")])
    f = decide_mod.decide(con, Slots(crop="basmati", variety="pusa1121", quantity=40, vehicle="tractor_trolley"),
                          today=TODAY, origin=NEAR)
    assert f["variety_found"] is True and f["msp"]["has_msp"] is False
    t = compose.templates()
    for key in ("variety_used", "variety_missing", "variety_hint", "msp_no_dates"):
        found = {lang: sorted(re.findall(r"\{(\w+)\}", t[lang][key])) for lang in compose.LANGS}
        assert len({tuple(v) for v in found.values()}) == 1, key           # same placeholders in all four
        assert not any(re.search(r"[0-9०-९]", t[lang][key]) for lang in compose.LANGS), key
    for lang in ("hi", "awadhi", "bhojpuri"):                              # the Hindi voice reads words, not digits
        r = compose.render(f, lang, voice=True)
        assert "variety_used" in r["parts"] and not re.search(r"[0-9०-९]", r["voice_text"])
    assert "1121" in compose.render(f, "hi")["text"]


def test_msp_without_purchase_dates_does_not_claim_buying_is_closed():
    from app.engine import msp
    st = msp.msp_status("groundnut", date(2026, 12, 6))
    assert st["msp_rs_per_qtl"] == 7517 and st["window"] is None and st["status"] == "no_dates"
    assert compose.plan_parts({"action": "msp_only", "crop": "groundnut", "msp": st}) == ["msp_pss"]


def test_coarse_grains_are_bought_only_in_their_listed_districts():
    from app.engine import msp
    here = msp.msp_status("maize", date(2026, 12, 6), district="Hardoi")
    assert here["status"] == "open" and here["window"]["end"] == "2026-12-31"
    assert compose.plan_parts({"action": "msp_only", "crop": "maize", "msp": here}) == \
        ["msp_open", "msp_quality", "msp_centre_how"]                      # no allowance announced for maize
    away = msp.msp_status("maize", date(2026, 12, 6), district="Lucknow")
    assert away["status"] == "not_here" and away["window"] is None
    assert compose.plan_parts({"action": "msp_only", "crop": "maize", "msp": away}) == ["msp_not_here"]
