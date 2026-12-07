"""How well a farmer's words are understood, per language: the crop, the quantity with its unit, the place and the
language itself, by the rules alone and with the LLM in front (the live path). Test questions in
data/eval/questions.yaml; the answer's numbers never depend on the LLM, only this understanding step does.

    python -m app.eval_language            (from backend/; writes data/language_eval.json)
"""
import json
import time
from collections import Counter

import yaml

from . import db
from .config import settings
from .engine import places, units
from .language import llm, parse, rules_parser
from .language.slots import Slots

CHECKS = ("crop", "quantity", "place", "language")


def score(s: Slots, want: dict, lang: str) -> dict[str, bool]:
    qty = s.quantity is not None and s.unit is not None and abs(
        units.to_quintals(s.quantity, s.unit) - units.to_quintals(want["qty"], want["unit"])) < 1e-6
    place = any(p and places.same_district(p, want["place"]) for p in (s.district, s.village))
    return {"crop": s.crop == want["crop"], "quantity": qty, "place": place, "language": s.language == lang}


def tally(marks: list[dict[str, bool]]) -> dict:
    n = len(marks)
    return {"n": n, **{k: sum(m[k] for m in marks) for k in CHECKS}, "all": sum(all(m.values()) for m in marks)}


def run(questions: dict, with_llm: bool, pause: float = 0.0) -> dict:
    out, misses, models = {}, [], Counter()
    for lang, items in questions.items():
        rules_marks, llm_marks, fell_back = [], [], 0
        for q in items:
            r = rules_parser.parse(q["text"])
            rules_marks.append(score(r, q, lang))
            if with_llm:
                s = parse.parse_query(q["text"])
                fell_back += s.parser != "llm"          # rate-limited or failed: the rules answered
                models[llm.model_name() if s.parser == "llm" else "rules"] += 1
                llm_marks.append(score(s, q, lang))
                wrong = [k for k, ok in llm_marks[-1].items() if not ok]
                if wrong:
                    misses.append({"lang": lang, "text": q["text"], "wrong": wrong,
                                   "got": {"crop": s.crop, "quantity": s.quantity, "unit": s.unit,
                                           "place": s.district or s.village, "language": s.language}})
                time.sleep(pause)
        out[lang] = {"rules": tally(rules_marks), **({"llm": tally(llm_marks), "llm_fell_back": fell_back}
                                                     if with_llm else {})}
    return {"by_language": out, "misses": misses, "answered_by": dict(models)}


def main() -> int:
    questions = yaml.safe_load((settings.data_dir / "eval" / "questions.yaml").read_text(encoding="utf-8"))
    with_llm = llm.client() is not None
    result = run(questions, with_llm, pause=4.0 if with_llm else 0.0)   # 4 s apart: Groq's free 8,000 tokens a minute
    path = settings.data_dir / "language_eval.json"
    before = json.loads(path.read_text(encoding="utf-8")) if path.exists() else None
    report = {"generated_at": db.now_utc(),
              "set": "12 questions per language, written for this check in Devanagari and Roman script, from "
                     "districts across UP; not recorded speech, and written by us, not by native speakers. The first "
                     "run (first_run) was held out; its misses were then fixed.",
              "checks": list(CHECKS), **result,
              # the run on questions no rule had been written for; the misses were then fixed, so later runs are
              # no longer held out
              "first_run": (before or {}).get("first_run") or (before and {
                  k: before.get(k) for k in ("generated_at", "by_language", "misses", "answered_by")})}
    path.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(report["by_language"], indent=1))
    print(f"{len(report['misses'])} questions with a miss; wrote {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
