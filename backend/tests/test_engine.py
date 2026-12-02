from datetime import date

import pytest

from app.engine import msp, takehome, units
from app.engine.takehome import Charges, Vehicle

TROLLEY = Vehicle("t", "ट्रैक्टर-ट्रॉली", capacity_qtl=40, base_trip_rs=800, per_km_rs=30, assumption=True, source="test")
NO_CHARGES = Charges(commission_pct=0, hammali_rs_per_qtl=0, weighing_rs_per_qtl=0, assumption=False, source="test")
CHARGES = Charges(commission_pct=2, hammali_rs_per_qtl=8, weighing_rs_per_qtl=2, assumption=True, source="test")


# --- take-home, worked by hand ---

def test_full_load():
    # 40 qtl at Rs 1,340, 38 km: 1 trip = 800 + 30*38 = 1,940
    # gross 53,600; commission 2% = 1,072; handling 10*40 = 400; net = 53,600 - 1,940 - 1,072 - 400 = 50,188
    r = takehome.net_take_home(1340, 40, TROLLEY, 38, CHARGES)
    assert r["trips"] == 1
    assert r["transport"] == pytest.approx(1940)
    assert r["net_total"] == pytest.approx(50188)
    assert r["net_per_qtl"] == pytest.approx(1254.7)
    assert r["assumed"] is True


def test_part_load_pays_for_whole_trips():
    # 41 qtl needs 2 trolley trips; 8 qtl still pays one full trip
    assert takehome.trips_needed(41, TROLLEY) == 2
    assert takehome.transport_cost(41, TROLLEY, 10) == pytest.approx(2 * (800 + 300))
    small = takehome.net_take_home(1250, 8, TROLLEY, 10, NO_CHARGES)
    assert small["transport_per_qtl"] == pytest.approx(1100 / 8)


def test_zero_km_still_pays_base_charge():
    assert takehome.transport_cost(20, TROLLEY, 0) == pytest.approx(800)


def test_net_can_go_negative_and_ranking():
    far = takehome.net_take_home(100, 1, TROLLEY, 200, NO_CHARGES)
    assert far["net_total"] < 0
    near = takehome.net_take_home(1250, 40, TROLLEY, 12, CHARGES)
    best = takehome.net_take_home(1340, 40, TROLLEY, 38, CHARGES)
    assert takehome.rank([near, far, best])[0] is best


def test_load_size_flips_the_answer():
    # small load: nearest mandi wins; big load: the farther, better-paying mandi wins
    small_near = takehome.net_take_home(1250, 5, TROLLEY, 12, CHARGES)["net_total"]
    small_far = takehome.net_take_home(1340, 5, TROLLEY, 38, CHARGES)["net_total"]
    big_near = takehome.net_take_home(1250, 40, TROLLEY, 12, CHARGES)["net_total"]
    big_far = takehome.net_take_home(1340, 40, TROLLEY, 38, CHARGES)["net_total"]
    assert small_near > small_far
    assert big_far > big_near


def test_bad_inputs():
    with pytest.raises(ValueError):
        takehome.trips_needed(0, TROLLEY)
    with pytest.raises(ValueError):
        takehome.transport_cost(10, TROLLEY, -1)


def test_costs_yaml_loads_and_is_flagged():
    v = takehome.vehicles()
    assert {"tractor_trolley", "pickup", "truck"} <= set(v)
    assert all(x.assumption for x in v.values())  # flip to real quotes later; the UI shows "assumed" meanwhile


# --- units ---

@pytest.mark.parametrize("qty,unit,expected", [
    (40, "quintal", 40), (40, "कुंतल", 40), (500, "kg", 5), (2, "tonne", 20), (80, "bori", 40), (80, "बोरी", 40),
])
def test_to_quintals(qty, unit, expected):
    assert units.to_quintals(qty, unit) == pytest.approx(expected)


def test_units_round_trip_and_errors():
    assert units.to_quintals(10, "bag", bag_kg=60) == pytest.approx(6)
    assert units.tonnes_to_quintals(1.5) == pytest.approx(15)
    assert units.rs_per_qtl_to_rs_per_kg(1340) == pytest.approx(13.4)
    with pytest.raises(ValueError):
        units.to_quintals(1, "litre")


# --- district names across sources ---

@pytest.mark.parametrize("a,b", [
    ("Raebarelli", "Rae Bareli"), ("Farukhabad", "Farrukhabad"), ("Kannuj", "Kannauj"),
    ("Khiri (Lakhimpur)", "Lakhimpur Kheri"), ("Faizabad", "Ayodhya"), ("Mau(Maunathbhanjan)", "Mau"),
])
def test_district_spellings_match(a, b):
    from app.engine.places import same_district
    assert same_district(a, b)


# --- MSP rules ---

def test_potato_has_no_msp():
    s = msp.msp_status("potato", date(2026, 11, 26))
    assert s["has_msp"] is False and "no MSP" in s["note"]


def test_paddy_common_vs_grade_a_and_window():
    common = msp.msp_status("paddy", date(2026, 11, 26), district="Barabanki")
    grade_a = msp.msp_status("paddy", date(2026, 11, 26), variety="grade A", district="Barabanki")
    assert common["msp_rs_per_qtl"] == 2441 and grade_a["msp_rs_per_qtl"] == 2461
    assert common["procurement_open"] is True
    assert common["window"]["end"] == "2027-02-28"
    after = msp.msp_status("paddy", date(2027, 3, 15), district="Barabanki")
    assert after["procurement_open"] is False


def test_wheat_has_msp_but_no_window_yet_and_unknown_crop():
    w = msp.msp_status("wheat", date(2026, 11, 26))
    assert w["msp_rs_per_qtl"] == 2610 and w["procurement_open"] is False and w["window"] is None
    assert msp.msp_status("banana", date(2026, 11, 26))["known"] is False
