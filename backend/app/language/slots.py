"""What we extract from a farmer's question. Shared by the Claude parser and the rule-based fallback."""
from typing import Literal

from pydantic import BaseModel

Language = Literal["hi", "awadhi", "bhojpuri", "en"]
Crop = Literal["potato", "paddy", "wheat", "mustard", "onion"]
Vehicle = Literal["tractor_trolley", "pickup", "truck"]
Intent = Literal["advice", "price", "msp", "other"]


class Slots(BaseModel):
    language: Language = "hi"
    intent: Intent = "advice"
    crop: Crop | None = None
    variety: str | None = None          # e.g. "common" / "grade_a" for paddy
    quantity: float | None = None
    unit: str | None = None             # canonical: qtl | kg | tonne | bag
    village: str | None = None
    district: str | None = None
    vehicle: Vehicle | None = None
    sell_within_days: int | None = None
    parser: Literal["claude", "rules"] = "rules"

    def missing(self) -> list[str]:
        """Fields we must ask the farmer for before giving advice."""
        need = [] if self.crop else ["crop"]
        if self.intent != "msp":  # price and advice answers are take-home for the farmer's own load
            if self.quantity is None:
                need.append("quantity")
            if not (self.village or self.district):
                need.append("location")
        return need
