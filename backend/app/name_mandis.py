"""Hindi (Devanagari) names for the mandis the team hasn't named yet, written once by the project's LLM and saved to
data/language/mandi_names_ai.yaml marked AI-written and unchecked. Answers, voice and the web use them after the
team's own names (templates.yaml names.mandis). Never run live: a name is a lookup, not a model call.

    python -m app.name_mandis            (from backend/; needs LLM_API_KEY or ANTHROPIC_API_KEY)
"""
import re
import time
from datetime import date

import yaml

from . import db
from .config import BACKEND
from .language import compose, llm

OUT = BACKEND / "data" / "language" / "mandi_names_ai.yaml"
BATCH = 20
DEVANAGARI = re.compile(r"[ऀ-ॿ]+(?:[ ()\-][ऀ-ॿ()]+)*")

SYSTEM = """You write the Hindi names of mandi towns in Uttar Pradesh, in Devanagari, the way local people write them
on signboards and in Hindi newspapers: the town's common Hindi spelling, not a letter-by-letter transliteration of the
English. Leave out "APMC". Write a town that is one word in Hindi as one word, even when the English splits it.
Each line is: number. mandi name | district. The district is only there to tell same-named towns apart: never put it
in the answer. Keep a bracketed part only if it is in the mandi name itself, and write it in Hindi.
Examples: Barabanki APMC | Barabanki -> बाराबंकी; Mishrit APMC | Sitapur -> मिसरिख; Viswan APMC | Sitapur -> बिसवां;
Badayoun APMC | Badaun -> बदायूं; Buland Shahr APMC | Bulandshahar -> बुलंदशहर; Anoop Shahar APMC | Bulandshahar ->
अनूपशहर; Faizabad APMC | Ayodhya -> फ़ैज़ाबाद.
Return one entry for every line, with its number."""

SCHEMA = {
    "type": "object",
    "properties": {"names": {"type": "array", "items": {
        "type": "object", "properties": {"n": {"type": "integer"}, "hindi": {"type": "string"}},
        "required": ["n", "hindi"], "additionalProperties": False}}},
    "required": ["names"], "additionalProperties": False,
}


def clean(hindi: str) -> str | None:
    """Devanagari letters, spaces, brackets and hyphens only: no digits, no Latin, nothing else."""
    hindi = " ".join(hindi.replace("एपीएमसी", "").split()).strip(" -")
    return hindi if DEVANAGARI.fullmatch(hindi) and not re.search(r"[०-९]", hindi) else None


def ask(batch: list[tuple[str, str]]) -> dict[str, str]:
    data = llm.structured(SYSTEM, "\n".join(f"{i}. {m} | {d}" for i, (m, d) in enumerate(batch, 1)), SCHEMA) or {}
    return {batch[e["n"] - 1][0]: h for e in data.get("names", []) if 1 <= e["n"] <= len(batch) and (h := clean(e["hindi"]))}


def write(saved: dict) -> None:
    OUT.write_text("# Hindi names of mandis, drafted by an LLM (python -m app.name_mandis). The team's own names in\n"
                   "# templates.yaml (names.mandis) win over these. Names listed under corrected were fixed by hand after a\n"
                   "# review of the draft; checked stays false until a person has checked every name.\n"
                   + yaml.safe_dump({"written_by": saved["written_by"], "date": saved["date"],
                                     "checked": saved.get("checked", False), "corrected": sorted(saved.get("corrected", [])),
                                     "names": dict(sorted(saved["names"].items()))}, allow_unicode=True, sort_keys=False),
                   encoding="utf-8")


def main() -> None:
    if not llm.client():
        raise SystemExit("no LLM key: set LLM_API_KEY (Groq) or ANTHROPIC_API_KEY")
    team = compose.templates()["names"]["mandis"]
    saved = (yaml.safe_load(OUT.read_text(encoding="utf-8")) or {}) if OUT.exists() else {}
    old = saved.get("names", {})
    todo = [(r["name"], r["district"]) for r in db.connect().execute("SELECT name, district FROM mandis ORDER BY district, name")
            if r["name"] not in team and r["name"] not in old]
    names = dict(old)
    for i in range(0, len(todo), BATCH):
        batch = todo[i:i + BATCH]
        got = ask(batch)
        for half in (batch[:len(batch) // 2], batch[len(batch) // 2:]):   # a short or failed reply: once more, smaller
            if missing := [x for x in half if x[0] not in got]:
                got |= ask(missing)
        names |= got
        print(f"{min(i + BATCH, len(todo))}/{len(todo)} asked, {len(got)} named ({llm.last_model})"
              + (f"; last error: {llm.last_error}" if len(got) < len(batch) and llm.last_error else ""))
        time.sleep(8)                                      # Groq's free tier: 8,000 tokens a minute
    write({**saved, "written_by": llm.model_name(), "date": date.today().isoformat(), "names": names})
    print(f"{len(names)} names in {OUT.name}; {len(todo) - (len(names) - len(old))} still unnamed")


if __name__ == "__main__":
    main()
