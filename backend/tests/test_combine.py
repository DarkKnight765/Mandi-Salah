"""Several crops sold together: every assignment of crops to mandis tried, shared trips costed per trip."""
from app.engine import combine, takehome


def opt(market, km, price, unusual=False):
    return {"market": market, "road_km": km, "modal_price": price, "unusual_price": unusual}


def facts(crop, qty, action, best, nearest, options, centre=None):
    return {"crop": crop, "qty_qtl": qty, "action": action, "best_mandi": best, "compare_mandi": nearest,
            "options": options, "msp_centre": centre}


FLEET = takehome.vehicles()     # tractor-trolley: 40 qtl a trip, Rs 800 + Rs 30/km (assumed)


def test_two_crops_share_one_trolley_when_that_pays_more():
    # Alone: potato sells at A (B adds only Rs 14/qtl, under the Rs 20 a move needs); tomato goes to B.
    potato = facts("potato", 20, "sell_here", "A", "A", [opt("A", 10, 1000), opt("B", 40, 1060)])
    tomato = facts("tomato", 20, "move", "B", "A", [opt("A", 10, 1900), opt("B", 40, 2000)])
    p = combine.plan([potato, tomato], FLEET, "tractor_trolley")
    # by hand: potato at A 20000 - 600 charges - 1100 trip = 18300; tomato at B 40000 - 1000 - 2000 = 37000
    assert p["alone"]["total"] == 55300
    # together at B: one 40-quintal trip of Rs 2000 for both: 20576 + 39000 - 2000
    assert p["plan"]["total"] == 57576 and p["gain_vs_alone"] == 2276 and p["differs"]
    assert [(r["crop"], r["place"], r["transport"]) for r in p["plan"]["rows"]] == [("potato", "B", 1000), ("tomato", "B", 1000)]
    assert p["plan"]["trips"] == [{"place": "B", "kind": "mandi", "km": 40, "vehicle": "tractor_trolley", "trips": 1,
                                   "qty_qtl": 40, "transport": 2000, "crops": ["potato", "tomato"]}]
    assert p["plans_checked"] == 4


def test_a_small_gain_keeps_each_crops_own_advice_but_still_shares_a_trip():
    # both crops' own best is B: same places, one trip instead of two
    potato = facts("potato", 20, "move", "B", "A", [opt("A", 10, 1000), opt("B", 40, 1100)])
    tomato = facts("tomato", 20, "move", "B", "A", [opt("A", 10, 1900), opt("B", 40, 2000)])
    p = combine.plan([potato, tomato], FLEET, "tractor_trolley")
    assert not p["differs"] and len(p["plan"]["trips"]) == 1 and p["gain_vs_alone"] == 2000   # one trip saved
    # a plan that leaves a crop's own advice for less than Rs 20/qtl on the whole load is not taken
    # (best: both at B, 55420, only Rs 120 over the advice's 55300 on 40 quintals)
    potato = facts("potato", 20, "sell_here", "A", "A", [opt("A", 10, 1000), opt("B", 40, 950)])
    tomato = facts("tomato", 20, "move", "B", "A", [opt("A", 10, 1900), opt("B", 40, 2000)])
    p = combine.plan([potato, tomato], FLEET, "tractor_trolley")
    assert not p["differs"] and p["plan"]["total"] == p["alone"]["total"] == 55300


def test_a_slip_price_a_wait_or_one_crop_alone_never_makes_a_plan():
    potato = facts("potato", 20, "sell_here", "A", "A", [opt("A", 10, 1000), opt("B", 40, 9000, unusual=True)])
    tomato = facts("tomato", 20, "move", "B", "A", [opt("A", 10, 1900), opt("B", 40, 2000)])
    p = combine.plan([potato, tomato], FLEET, "tractor_trolley")
    assert all(r["price"] != 9000 for r in p["plan"]["rows"])            # never a trip on a likely entry slip
    onion = facts("onion", 10, "store", "A", "A", [opt("A", 10, 1500)])
    p = combine.plan([potato, tomato, onion], FLEET, "tractor_trolley")
    assert p["left_out"] == [{"crop": "onion", "why": "store"}] and len(p["plan"]["rows"]) == 2
    assert combine.plan([potato, onion], FLEET, "tractor_trolley") is None


def test_the_purchase_centre_is_one_of_the_places():
    centre = {"centre": {"name": "Kendra"}, "msp": 2400, "allowance": 20, "road_km": 5}
    paddy = facts("paddy", 30, "sell_msp", "A", "A", [opt("A", 10, 2100)], centre)
    potato = facts("potato", 20, "sell_here", "A", "A", [opt("A", 10, 1000)])
    p = combine.plan([paddy, potato], FLEET, None)
    assert [(r["crop"], r["kind"]) for r in p["plan"]["rows"]] == [("paddy", "centre"), ("potato", "mandi")]
    assert p["plan"]["rows"][0]["charges"] == 0 and p["plan"]["rows"][0]["price"] == 2420
