"""The crop catalogue (data/crops.yaml): names, the words farmers use, the feed's commodity names and varieties.

    python -m app.crops      # what the feed reports that the catalogue doesn't map yet (crops and variety labels)
"""
import re
import sys
from functools import lru_cache

import yaml

from .config import BACKEND

ORDINARY = {"en": "ordinary", "hi": "सामान्य"}
_TOKEN = re.compile(r"[\wऀ-ॿ]+", re.UNICODE)


@lru_cache
def catalogue() -> dict:
    return yaml.safe_load((BACKEND / "data" / "crops.yaml").read_text(encoding="utf-8"))


def all_crops() -> dict[str, dict]:
    return catalogue()["crops"]


def keys() -> list[str]:
    return list(all_crops())


def _script(lang: str) -> str:
    return "en" if lang == "en" else "hi"


def name(crop: str, lang: str) -> str:
    return all_crops()[crop][_script(lang)]


def commodities(crop: str) -> list[str]:
    return all_crops()[crop]["commodities"]


def varieties(crop: str) -> dict[str, dict]:
    return all_crops()[crop]["varieties"]


def variety_name(crop: str, variety: str, lang: str) -> str:
    return varieties(crop)[variety][_script(lang)]


def variety_labels(crop: str, variety: str | None) -> set[str]:
    """The feed's labels for a variety (empty: the feed publishes no separate price for it)."""
    return set(varieties(crop)[variety]["feed"]) if variety in varieties(crop) else set()


@lru_cache
def _claimed(crop: str) -> frozenset[str]:
    """Labels that other crops on the same commodities claim with only_feed; this crop leaves them out."""
    mine = set(commodities(crop))
    return frozenset(label for k, c in all_crops().items()
                     if k != crop and c.get("only_feed") and mine & set(c["commodities"]) for label in c["only_feed"])


def belongs(crop: str, label: str | None) -> bool:
    """Does a feed row with this variety label count as this crop?"""
    only = all_crops()[crop].get("only_feed")
    return (label or "") in only if only else (label or "") not in _claimed(crop)


def label_filter(crop: str, column: str = "variety") -> tuple[str, list]:
    """The SQL condition (and its parameters) that keeps only this crop's rows of its commodities."""
    only = all_crops()[crop].get("only_feed")
    labels = sorted(only) if only else sorted(_claimed(crop))
    if not labels:
        return "", []
    return f" AND COALESCE({column}, '') {'IN' if only else 'NOT IN'} ({','.join('?' * len(labels))})", labels


@lru_cache(maxsize=4096)
def owner(commodity: str, label: str | None) -> str | None:
    """The crop a feed row belongs to, if any."""
    return next((k for k, c in all_crops().items() if commodity in c["commodities"] and belongs(k, label)), None)


def variety_of(crop: str, label: str | None) -> str | None:
    """The catalogue variety a feed label stands for."""
    return next((v for v, d in varieties(crop).items() if label in d["feed"]), None)


def label_name(crop: str, label: str | None, lang: str) -> str:
    """How a feed label reads: the catalogue's variety name, "ordinary" when it names no variety, else as published."""
    v = variety_of(crop, label)
    if v:
        return variety_name(crop, v, lang)
    return ORDINARY[_script(lang)] if not label or label in catalogue()["ordinary_labels"] else label


def class_name(crop: str, cls: str, lang: str) -> str:
    """A 'variety|grade' price class for people: 'Desi · FAQ', 'ordinary · FAQ'."""
    label, _, grade = cls.partition("|")
    return " · ".join(x for x in (label_name(crop, label, lang), grade) if x)


def _hits(text: str, words: list[str]) -> list[str]:
    tokens = set(_TOKEN.findall(text))
    return [w for w in words if (w in text if (" " in w or "-" in w) else w in tokens)]


def _longest(text: str, entries: dict[str, dict]) -> str | None:
    """The entry whose words cover the most of the text (earlier entries win ties)."""
    best: tuple[int, str] | None = None
    for key, entry in entries.items():
        score = sum(map(len, set(_hits(text, entry["words"]))))
        if score and (best is None or score > best[0]):
            best = (score, key)
    return best[1] if best else None


# "jau" is barley, but after a verb it is "jaun" (I go): "ek mahina ruk jau to?" asks whether to wait (8 Dec)
_JAU_VERB = re.compile(r"\b(ruk|rok|chala|chal|bech|le|ho|aa|rah|de|nikal)\s+jau\b")


def find_crop(text: str) -> str | None:
    """The crop a (lower-cased) text names. The crop whose words cover the most wins: "basmati dhan" is basmati."""
    return _longest(_JAU_VERB.sub(r"\1", text), all_crops())


def mentions(text: str) -> list[tuple[int, int, str]]:
    """Every crop a (lower-cased) text names, as (start, end, crop) of its first word, in text order:
    "40 qtl aloo aur 20 qtl tamatar" names potato, then tomato. Of two crops that share the feed's commodities
    ("basmati dhan" also says dhan), only the one whose words cover more is kept, as in find_crop."""
    text = _JAU_VERB.sub(lambda m: m[1] + " " * (len(m[0]) - len(m[1])), text)   # same length: spans stay true
    found = []
    for key, entry in all_crops().items():
        words = set(_hits(text, entry["words"]))
        spans = [(m.start(), m.end()) for w in words for m in re.finditer(rf"(?<![\wऀ-ॿ]){re.escape(w)}(?![\wऀ-ॿ])", text)]
        if spans:
            found.append((sum(map(len, words)), *min(spans), key))
    keep = [f for f in found if not any(g[0] > f[0] and set(commodities(g[3])) & set(commodities(f[3])) for g in found)]
    return sorted((a, b, k) for _, a, b, k in keep)


def find_variety(crop: str | None, text: str | None) -> str | None:
    """The catalogue variety a (lower-cased) text names for this crop."""
    return _longest(text, varieties(crop)) if crop in all_crops() and text else None


def variety_word(text: str | None) -> str | None:
    """The longest variety word of any crop in a (lower-cased) text, as said: a follow-up like "chipsona" names a
    variety before the crop is known; Slots maps it once it is."""
    hits = [w for c in all_crops().values() for v in c["varieties"].values() for w in _hits(text or "", v["words"])]
    return max(hits, key=len) if hits else None


def public() -> list[dict]:
    """The catalogue for the web app: names and varieties, in catalogue order."""
    return [{"key": k, "en": c["en"], "hi": c["hi"],
             "varieties": [{"key": v, "en": d["en"], "hi": d["hi"], "in_feed": bool(d["feed"])}
                           for v, d in c["varieties"].items()]}
            for k, c in all_crops().items()]


def unmapped(con, since: str, min_mandis: int = 3) -> tuple[list, list]:
    """Feed labels of catalogue crops that no variety maps (and that aren't 'ordinary'), and commodities no crop
    claims, each with how many mandis reported it since `since`."""
    rows = con.execute("SELECT commodity, COALESCE(variety, '') v, count(DISTINCT market) n FROM prices "
                       "WHERE source = 'datagov' AND date >= ? GROUP BY commodity, v", (since,)).fetchall()
    labels, others = {}, {}
    for commodity, label, n in rows:
        crop = owner(commodity, label)
        if crop is None:
            if not any(commodity in c["commodities"] for c in all_crops().values()):
                others[commodity] = others.get(commodity, 0) + n
        elif not variety_of(crop, label) and label not in catalogue()["ordinary_labels"] and n >= min_mandis:
            labels[(crop, label)] = labels.get((crop, label), 0) + n
    return (sorted(((c, l, n) for (c, l), n in labels.items()), key=lambda x: (x[0], -x[2])),
            sorted(((c, n) for c, n in others.items() if n >= min_mandis), key=lambda x: -x[1]))


def main() -> int:
    from datetime import timedelta

    from . import db
    from .engine.decide import today_ist
    sys.stdout.reconfigure(encoding="utf-8")
    since = (today_ist() - timedelta(days=365)).isoformat()
    labels, others = unmapped(db.connect(), since)
    print(f"Variety labels of our crops that no variety maps (mandis reporting since {since}):")
    for crop, label, n in labels:
        print(f"  {crop:14} {label!r:40} {n}")
    print("\nCommodities no crop covers yet (mandis reporting, summed over their varieties):")
    for commodity, n in others:
        print(f"  {commodity!r:50} {n}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
