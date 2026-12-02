"""MSP and procurement status from data/rules/msp.yaml. Deterministic; the LLM never decides this."""
from datetime import date

from . import rules
from .places import same_district


def msp_status(crop: str, on: date, variety: str | None = None, district: str | None = None) -> dict:
    cfg = rules.load("msp")
    c = cfg["crops"].get(crop.lower())
    if c is None:
        return {"crop": crop, "known": False, "has_msp": False,
                "note": "We don't have verified MSP rules for this crop.", "checked_on": str(cfg["checked_on"])}
    if not c.get("msp"):
        return {"crop": crop, "known": True, "has_msp": False, "note": c["note"], "source": c["source"],
                "source_url": c["source_url"], "checked_on": str(cfg["checked_on"])}

    msp_table = c["msp"]
    key = (variety or "").lower().replace(" ", "_").replace("-", "_")
    msp_value = msp_table.get(key) or msp_table.get("common") or msp_table.get("default")
    proc = c.get("procurement", {})
    window = _window_for(proc.get("windows", []), district)
    open_now = bool(window) and window["start"] <= on <= window["end"]
    return {
        "crop": crop, "known": True, "has_msp": True, "season": c["season"],
        "msp_rs_per_qtl": msp_value, "msp_table": msp_table,
        "procurement_open": open_now,
        "window": {k: str(v) if isinstance(v, date) else v for k, v in window.items() if k != "districts"}
        if window else None,
        "procurement_note": proc.get("note", ""),
        "who": proc.get("who", ""),
        "registration": proc.get("registration", ""),
        "source": c["source"], "source_url": c["source_url"], "checked_on": str(cfg["checked_on"]),
    }


def _window_for(windows: list[dict], district: str | None) -> dict | None:
    if not windows:
        return None
    if district:
        for w in windows:
            if any(same_district(district, x) for x in w.get("districts", [])):
                return w
    return windows[0]
