import httpx

from app.collectors import ceda


def test_client_unwraps_the_live_response_and_names_match_agmarknet():
    # shape seen from the live API on 2 Dec 2026
    body = {"output": {"type": "success", "message": "Data exists",
                       "data": [{"commodity_id": 24, "commodity_name": "Potato"},
                                {"commodity_id": 152, "commodity_name": "Sweet Potato"}]}}
    c = ceda.CedaClient("k", client=httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, json=body))))
    items = c.commodities()
    assert ceda.find_commodity_id(items, ceda.COMMODITIES["Potato"]) == 24   # never "Sweet Potato"

    assert ceda.market_key("Hargaon (Laharpur)") == ceda.market_key("Hargaon (Laharpur) APMC")
    assert ceda.market_key("Lucknow") == ceda.market_key("Lucknow APMC") != ceda.market_key("Banthara APMC")
