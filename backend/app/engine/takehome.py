"""Net take-home per mandi: what the farmer keeps after transport and mandi deductions, for his load and vehicle.

Transport is priced per trip, because a part load still pays for a whole trip:
    trips = ceil(quantity / vehicle capacity)
    transport = trips x (base charge + per-km rate x road km)
"""
import math
from dataclasses import dataclass

from . import rules


@dataclass(frozen=True)
class Vehicle:
    key: str
    name_hi: str
    capacity_qtl: float
    base_trip_rs: float
    per_km_rs: float
    assumption: bool
    source: str


@dataclass(frozen=True)
class Charges:
    commission_pct: float
    hammali_rs_per_qtl: float
    weighing_rs_per_qtl: float
    assumption: bool
    source: str


def vehicles() -> dict[str, Vehicle]:
    return {k: Vehicle(key=k, **v) for k, v in rules.load("costs")["vehicles"].items()}


def charges() -> Charges:
    return Charges(**rules.load("costs")["charges"])


def trips_needed(qty_qtl: float, vehicle: Vehicle) -> int:
    if qty_qtl <= 0:
        raise ValueError("quantity must be positive")
    return math.ceil(qty_qtl / vehicle.capacity_qtl)


def transport_cost(qty_qtl: float, vehicle: Vehicle, road_km: float) -> float:
    if road_km < 0:
        raise ValueError("distance can't be negative")
    return trips_needed(qty_qtl, vehicle) * (vehicle.base_trip_rs + vehicle.per_km_rs * road_km)


def net_take_home(modal_price: float, qty_qtl: float, vehicle: Vehicle, road_km: float, ch: Charges) -> dict:
    """All money in Rs. Per-quintal figures are totals divided by the load."""
    gross = modal_price * qty_qtl
    transport = transport_cost(qty_qtl, vehicle, road_km)
    commission = gross * ch.commission_pct / 100
    handling = (ch.hammali_rs_per_qtl + ch.weighing_rs_per_qtl) * qty_qtl
    net = gross - transport - commission - handling
    return {
        "price_per_qtl": modal_price,
        "qty_qtl": qty_qtl,
        "road_km": road_km,
        "trips": trips_needed(qty_qtl, vehicle),
        "gross": gross,
        "transport": transport,
        "commission": commission,
        "handling": handling,
        "net_total": net,
        "net_per_qtl": net / qty_qtl,
        "transport_per_qtl": transport / qty_qtl,
        "charges_per_qtl": (commission + handling) / qty_qtl,
        "assumed": vehicle.assumption or ch.assumption,
    }


def rank(options: list[dict]) -> list[dict]:
    """options: dicts with at least 'net_total'. Highest take-home first."""
    return sorted(options, key=lambda o: o["net_total"], reverse=True)
