"""How well follow-up questions are understood, per language: a change of one thing must come out as that change (so
the engine decides again), and a question about the answer as the topic whose checked part answers it, or none.
By the rules alone and with the LLM in front (the live path). Questions in data/eval/followups.yaml; the replies
themselves are template parts filled by code, so only this choosing step is measured.

    python -m app.eval_followup            (from backend/; writes data/followup_eval.json)
"""
import json
import time
from collections import Counter
from datetime import date

import yaml

from . import db
from .config import settings
from .engine import msp, places
from .language import followup, llm, parse, rules_parser
from .language.slots import Slots

# the answer every follow-up in the set comes after
OLD = Slots(crop="paddy", quantity=40, unit="qtl", district="Pilibhit")
FACTS = {"action": "move", "crop": "paddy", "best_mandi": "Bareilly APMC", "compare_mandi": "Puranpur APMC",
         "msp": msp.msp_status("paddy", date(2026, 12, 8), district="Pilibhit")}


def understand(text: str, with_llm: bool) -> tuple[dict, str]:
    """What the follow-up came out as: {"change": {...}} or {"topic": ...}; and who read it (llm or rules)."""
    new = parse.parse_query(text) if with_llm else rules_parser.parse(text)
    if changed := followup.changes(OLD, new, FACTS):
        return {"change": {k: getattr(new, k) for k in changed}}, new.parser
    topic, by = followup.classify(text, OLD.crop) if with_llm else (followup.rules_topic(text), "rules")
    return {"topic": topic}, by


def right(got: dict, want: dict) -> bool:
    if "topic" in want:
        return got.get("topic") == want["topic"]
    have = dict(got.get("change") or {})
    if "village" in have and "district" in have and (places.same_district(str(have["village"]), str(have["district"]))
                                                     or rules_parser.names(str(have["village"]), str(have["district"]))):
        del have["village"]           # "Shahjahanpur" (or शाहजहांपुर) read as both village and district: one place
    return set(have) == set(want["change"]) and all(
        places.same_district(str(have[k]), str(v)) if k == "district" else have[k] == v for k, v in want["change"].items())


def run(questions: dict, with_llm: bool, pause: float = 0.0) -> dict:
    out, misses, models = {}, [], Counter()
    for lang, items in questions.items():
        tally = {"rules": 0, **({"llm": 0, "llm_fell_back": 0} if with_llm else {})}
        for q in items:
            want = {k: q[k] for k in ("topic", "change") if k in q}
            got, _ = understand(q["text"], False)
            tally["rules"] += right(got, want)
            if with_llm:
                got, by = understand(q["text"], True)
                tally["llm"] += right(got, want)
                tally["llm_fell_back"] += by != "llm"
                models[llm.model_name() if by == "llm" else "rules"] += 1
                if not right(got, want):
                    misses.append({"lang": lang, "text": q["text"], "want": want, "got": got})
                time.sleep(pause)
        out[lang] = {"n": len(items), **tally}
    return {"by_language": out, "misses": misses, "answered_by": dict(models)}


def main() -> int:
    questions = yaml.safe_load((settings.data_dir / "eval" / "followups.yaml").read_text(encoding="utf-8"))
    with_llm = llm.client() is not None
    result = run(questions, with_llm, pause=4.0 if with_llm else 0.0)   # Groq's free 8,000 tokens a minute
    path = settings.data_dir / "followup_eval.json"
    before = json.loads(path.read_text(encoding="utf-8")) if path.exists() else None
    report = {"generated_at": db.now_utc(),
              "set": "20 follow-ups per language after one paddy answer: 14 questions about the answer (8 topics, 2 "
                     "that no checked part answers) and 4 changes of one thing (load, crop, place, vehicle); written "
                     "for this check, typed, not recorded speech, and written by us, not by native speakers.",
              **result,
              # the first run, on questions written before it; later runs may follow fixes and are no longer held out
              "first_run": (before or {}).get("first_run") or (before and {
                  k: before.get(k) for k in ("generated_at", "by_language", "misses", "answered_by")})}
    path.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(report["by_language"], indent=1))
    print(f"{len(report['misses'])} misses with the LLM; wrote {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
