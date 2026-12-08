"""Discovery uses the proposed sale date and deterministic rules, including unknown or expired windows."""
from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.engine import rules
from app.main import app

client = TestClient(app)


def matches(**changes):
    data = {"crop": "paddy", "district": "Barabanki", "need": "selling", **changes}
    result = client.post("/api/schemes/discover", json=data)
    assert result.status_code == 200
    return result.json()


def test_procurement_checks_intended_date_and_registration():
    window = next(w for w in rules.load("msp")["crops"]["paddy"]["windows"] if "Ayodhya" in w.get("divisions", []))
    for when, status in [(window["start"] - timedelta(days=1), "upcoming"), (window["start"], "open"),
                         (window["end"], "open"), (window["end"] + timedelta(days=1), "over")]:
        result = matches(sale_date=when.isoformat())
        assert result["matches"][0]["status"] == status
        assert ("registration" in result["questions"]) == (status != "over")
    assert matches(sale_date=window["start"].isoformat(), registration="yes")["matches"][0]["check"] != matches(
        sale_date=window["start"].isoformat(), registration="no")["matches"][0]["check"]


def test_only_a_sourced_local_window_can_be_open():
    assert matches(district="")["matches"][0]["status"] == "by_district"
    assert matches(crop="wheat")["matches"][0]["status"] == "no_dates"
    q = client.get("/api/schemes/procurement", params={"crop": "paddy", "district": "Barabanki", "sale_date": "2026-12-08"})
    assert q.status_code == 200
    assert q.json()["status"] == matches(sale_date="2026-12-08")["matches"][0]["status"]
    assert client.post("/api/schemes/discover", json={"crop": "invalid"}).status_code == 422


def test_land_followup_and_local_insurance_check():
    assert matches(need="income", land="tenant_only")["matches"] == []
    support = matches(need="income", land="unknown")["matches"][0]
    assert support["id"] == "pm-kisan" and support["source"].startswith("https://pmkisan.gov.in/")
    assert matches(need="loss", insured="yes")["matches"][0]["check"] != matches(need="loss", insured="no")["matches"][0]["check"]
    assert matches(crop="potato", need="storage", language="hi")["matches"][0]["status"] == "reported"
    assert matches(crop="wheat", need="storage")["matches"] == []
    districts = client.get("/api/schemes/districts").json()
    assert len(districts) == 75 and {"en": "Barabanki", "hi": "बाराबंकी"} in districts
