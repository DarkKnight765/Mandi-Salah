import httpx

from app.collectors import datagov


def rec(market, modal, date="26/11/2026", commodity="Potato"):
    return {"state": "Uttar Pradesh", "district": "Lucknow", "market": market, "commodity": commodity,
            "variety": "Desi", "grade": "FAQ", "arrival_date": date,
            "min_price": "1100", "max_price": "1400", "modal_price": str(modal)}


def test_paginates_until_empty_dedupes_and_retries():
    # The server caps pages at 2 records (below our limit), repeats one record across pages, and rate-limits once.
    pages = {0: [rec("Lucknow", 1250), rec("Barabanki", 1340)],
             2: [rec("Barabanki", 1340), rec("Sitapur", 1400)],
             4: [rec("Banda", 1200)],
             5: []}
    calls = {"n": 0}

    def handler(request: httpx.Request):
        calls["n"] += 1
        if calls["n"] == 2:
            return httpx.Response(429, json={"error": "Rate limit exceeded"})
        offset = int(request.url.params["offset"])
        return httpx.Response(200, json={"total": 99, "records": pages[offset]})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    rows = datagov.fetch(client, "test-key", sleep=lambda s: None)

    assert sorted(r["market"] for r in rows) == ["Banda", "Barabanki", "Lucknow", "Sitapur"]
    by_market = {r["market"]: r for r in rows}
    assert by_market["Barabanki"]["modal_price"] == 1340.0
    assert by_market["Lucknow"]["date"] == "2026-11-26"
    assert all(r["source"] == "datagov" for r in rows)


def test_normalize_handles_old_field_names_and_bad_rows():
    old = {"State": "Uttar Pradesh", "District": "Lucknow", "Market": "Lucknow", "Commodity": "Wheat",
           "Variety": "Dara", "Grade": "FAQ", "Arrival_Date": "26/11/2026",
           "Min_x0020_Price": "2,400", "Max_x0020_Price": "2,500", "Modal_x0020_Price": "2,450"}
    row = datagov.normalize(old, "t")
    assert row["modal_price"] == 2450.0 and row["commodity"] == "Wheat"
    assert datagov.normalize({"market": "X"}, "t") is None  # no date or commodity -> dropped


def test_errors_never_carry_api_keys():
    from app.collectors.http import redact
    msg = ("Client error '429' for url 'https://api.data.gov.in/resource/x?api-key=abc123def&format=json&offset=0' "
           "headers Authorization: Bearer s3cr3t-token")
    out = redact(msg)
    assert "abc123def" not in out and "s3cr3t-token" not in out
    assert "api-key=***&format=json" in out and "Bearer ***" in out


def test_pages_saved_before_a_persistent_429_are_kept_and_retry_after_is_honoured():
    waits, saved = [], []

    def handler(request: httpx.Request):
        if int(request.url.params["offset"]) == 0:
            return httpx.Response(200, json={"total": 99, "records": [rec("Lucknow", 1250), rec("Barabanki", 1340)]})
        return httpx.Response(429, headers={"Retry-After": "7"}, json={"error": "Rate limit exceeded"})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    try:
        datagov.fetch(client, "test-key", sleep=waits.append, save=saved.extend)
        raise AssertionError("expected the persistent 429 to raise")
    except httpx.HTTPStatusError:
        pass
    assert sorted(r["market"] for r in saved) == ["Barabanki", "Lucknow"]  # first page survived
    assert 7 in waits  # waited as long as the server asked


def test_history_day_keeps_only_the_asked_state_and_lowercases_capitalised_fields():
    seen = {}

    def handler(request: httpx.Request):
        seen.update(request.url.params)
        recs = [{"State": "Uttar Pradesh", "District": "Lucknow", "Market": "Banthara", "Commodity": "Potato",
                 "Commodity_Code": "24", "Variety": "Other", "Grade": "FAQ", "Arrival_Date": "01/12/2025",
                 "Min_Price": "1000", "Max_Price": "1200", "Modal_Price": "1100"},
                {"State": "Madhya Pradesh", "District": "Indore", "Market": "Indore", "Commodity": "Potato",
                 "Commodity_Code": "24", "Variety": "Other", "Grade": "FAQ", "Arrival_Date": "01/12/2025",
                 "Min_Price": "900", "Max_Price": "1000", "Modal_Price": "950"}]
        return httpx.Response(200, json={"total": 2, "records": recs})

    from datetime import date
    client = httpx.Client(transport=httpx.MockTransport(handler))
    rows = datagov.history_day(client, "k", "Potato", date(2025, 12, 1), sleep=lambda s: None)
    assert seen["filters[Arrival_Date]"] == "01/12/2025" and seen["filters[Commodity]"] == "Potato"
    assert [(r["market"], r["date"], r["modal_price"]) for r in rows] == [("Banthara", "2025-12-01", 1100.0)]


def test_history_day_without_a_commodity_asks_for_every_commodity():
    seen = {}

    def handler(request: httpx.Request):
        seen.update(request.url.params)
        return httpx.Response(200, json={"total": 0, "records": []})

    from datetime import date
    datagov.history_day(httpx.Client(transport=httpx.MockTransport(handler)), "k", None, date(2026, 11, 30),
                        sleep=lambda s: None)
    assert "filters[Commodity]" not in seen and seen["filters[Arrival_Date]"] == "30/11/2026"
