import httpx

from app.collectors import ceda


def test_client_unwraps_the_live_response_and_names_match_agmarknet():
    # shape seen from the live API on 2 Dec 2026
    body = {"output": {"type": "success", "message": "Data exists",
                       "data": [{"commodity_id": 24, "commodity_name": "Potato"},
                                {"commodity_id": 152, "commodity_name": "Sweet Potato"}]}}
    c = ceda.CedaClient("k", client=httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, json=body))),
                        min_interval=0)
    items = c.commodities()
    assert ceda.find_commodity_id(items, ceda.COMMODITIES["Potato"]) == 24   # never "Sweet Potato"

    assert ceda.market_key("Hargaon (Laharpur)") == ceda.market_key("Hargaon (Laharpur) APMC")
    assert ceda.market_key("Lucknow") == ceda.market_key("Lucknow APMC") != ceda.market_key("Banthara APMC")


def test_backfill_batches_districts_per_call_and_a_rerun_spends_no_quota(tmp_path):
    from datetime import date
    calls = []

    def api(request: httpx.Request):
        calls.append(request.url.path.rsplit("/", 1)[-1])
        body = {} if request.method == "GET" else __import__("json").loads(request.content)
        wrap = lambda data: httpx.Response(200, json={"output": {"type": "success", "data": data}})
        if request.url.path.endswith("commodities"):
            return wrap([{"commodity_id": 24, "commodity_name": "Potato"}])
        if request.url.path.endswith("geographies"):
            return wrap([{"census_state_id": 9, "census_district_id": 157, "census_district_name": "Lucknow"},
                         {"census_state_id": 9, "census_district_id": 176, "census_district_name": "Bara Banki"}])
        if request.url.path.endswith("markets"):
            mid = {157: 334, 176: 900}[body["district_id"]]
            return wrap([{"market_id": mid, "market_name": {334: "Lucknow", 900: "Barabanki"}[mid]}])
        assert sorted(body["district_id"]) == [157, 176] and sorted(body["market_id"]) == [334, 900]
        return wrap([{"date": "2024-01-02T00:00:00.000Z", "market_id": 900, "modal_price": 1200}])

    def run():
        c = ceda.CedaClient("k", client=httpx.Client(transport=httpx.MockTransport(api)), min_interval=0,
                            raw_dir=tmp_path, log=lambda *_: None)
        return list(ceda.backfill(c, date(2024, 1, 1), date(2025, 12, 31), crops=["Potato"],
                                  districts=["Lucknow", "Barabanki"], log=lambda *_: None))

    first = run()
    assert calls.count("prices") == 2                     # one call per year, both districts together in each
    assert first[0][1][0]["district"] == "Bara Banki" and first[0][1][0]["market"] == "Barabanki"
    n = len(calls)
    same = lambda b: [(k, [{x: y for x, y in r.items() if x != "pulled_at"} for r in rows]) for k, rows in b]
    assert same(run()) == same(first) and len(calls) == n  # rerun answered from data/raw, zero API calls


def test_a_gateway_timeout_splits_the_block_by_years_then_districts(tmp_path):
    import json
    from datetime import date
    seen = []

    def api(request: httpx.Request):
        body = json.loads(request.content)
        seen.append((body["from_date"][:4], body["to_date"][:4], len(body["district_id"])))
        if body["from_date"][:4] != body["to_date"][:4] or len(body["district_id"]) > 1:
            return httpx.Response(504, text="<html>504 Gateway Time-out</html>")     # too heavy for the server
        did = body["district_id"][0]
        return httpx.Response(200, json={"output": {"data": [
            {"date": f"{body['from_date'][:4]}-01-02T00:00:00.000Z", "market_id": did * 10, "modal_price": 1000}]}})

    c = ceda.CedaClient("k", client=httpx.Client(transport=httpx.MockTransport(api)), min_interval=0,
                        raw_dir=tmp_path, log=lambda *_: None, sleep=lambda s: None)
    rows = ceda.fetch_block(c, "prices", 24, {"Lucknow": 1, "Bara Banki": 2}, {10: ("A", "Lucknow"), 20: ("B", "Bara Banki")},
                            date(2024, 1, 1), date(2025, 12, 31), log=lambda *_: None)
    assert sorted((r["date"][:4], r["market_id"]) for r in rows) == [("2024", 10), ("2024", 20), ("2025", 10), ("2025", 20)]
    # one try per block, no retries burning quota: 2 years x 2 districts -> 1 + 2 + 4 calls
    assert len(seen) == 7
