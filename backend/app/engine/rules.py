"""Loads the YAML rule files once."""
from functools import lru_cache

import yaml

from ..config import BACKEND

RULES_DIR = BACKEND / "data" / "rules"


@lru_cache
def load(name: str) -> dict:
    return yaml.safe_load((RULES_DIR / f"{name}.yaml").read_text(encoding="utf-8"))
