from datetime import date

from fastapi.testclient import TestClient

from app import crops, main, schemes
from app.language import llm


def test_every_passage_names_its_source_date_link_and_crops():
    ps = schemes.passages()
    assert len({p["id"] for p in ps}) == len(ps) >= 15
    for p in ps:
        assert p["quote"].strip() and p["url"].startswith("https://") and p["publisher"] and p["about"]
        assert isinstance(p["official"], bool) and date.fromisoformat(p["date"]) <= date(2026, 12, 8)
        assert p["title"]["en"] and p["title"]["hi"] and p["lang"] in ("en", "hi") and p["words"]
        assert set(p["crops"]) <= set(crops.keys())


def test_keyword_rules_pick_by_whole_words_and_never_by_the_crop_alone():
    for q, want in {"dhan ka paisa kab milega?": "paddy_pay", "आलू 700 से कम बिका तो कोई मदद मिलेगी?": "potato_schemes",
                    "msp kaise tay hota hai": "msp_cost", "gehun bechne ke liye registration kahan karein": "wheat_register",
                    "चना मसूर सरकार खरीदती है?": "pss_up_rabi", "tractor par subsidy kitni hai": "none",
                    "pyaj": "none"}.items():
        assert schemes.pick_rules(q) == want, q


def test_the_llm_only_picks_an_id_and_the_reply_is_the_quote_itself(monkeypatch):
    monkeypatch.setattr(llm, "structured", lambda system, user, schema: {"pick": "pdps"})
    a = schemes.answer("sarson ka bhavantar")
    pdps = next(p for p in schemes.passages() if p["id"] == "pdps")
    assert a["by"] == llm.model_name() and a["passage"]["quote"] == pdps["quote"] and "about" not in a["passage"]
    monkeypatch.setattr(llm, "structured", lambda system, user, schema: {"pick": "none"})
    assert schemes.answer("aloo cold storage")["passage"] is None              # the model's none stands
    monkeypatch.setattr(llm, "structured", lambda system, user, schema: None)  # LLM down: the rules
    r = schemes.answer("आलू 700 से कम बिका तो कोई मदद मिलेगी?")
    assert (r["by"], r["passage"]["id"], r["helpline"]) == ("rules", "potato_schemes", "1800-1800-150")


def test_the_scheme_endpoints(monkeypatch):
    monkeypatch.setattr(llm, "client", lambda: None)
    api = TestClient(main.app)
    a = api.post("/api/schemes", json={"text": "dhan ka paisa kab milega?"}).json()
    assert a["passage"]["id"] == "paddy_pay" and a["passage"]["official"] is False
    assert len(api.get("/api/schemes").json()) == len(schemes.passages())
    assert api.post("/api/schemes", json={"text": "x"}).status_code == 422


def test_my_mandi_gets_its_crops_passages_quoted_as_written():
    from fastapi.testclient import TestClient
    from app import main
    api = TestClient(main.app)
    paddy = api.get("/api/schemes", params={"crop": "paddy"}).json()
    assert 1 <= len(paddy) <= 3 and all("paddy" in next(p for p in schemes.passages() if p["id"] == x["id"])["crops"] for x in paddy)
    by_id = {p["id"]: p for p in schemes.passages()}
    assert all(x["quote"] == by_id[x["id"]]["quote"] for x in paddy)                     # word for word
    sizes = [len(by_id[x["id"]]["crops"]) for x in paddy]
    assert sizes == sorted(sizes)                                                        # specific ones first
    assert api.get("/api/schemes", params={"crop": "no-such-crop"}).json() == []
    assert "quote" not in api.get("/api/schemes").json()[0]                             # the plain list is unchanged
