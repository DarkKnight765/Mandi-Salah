"""The second check on an LLM rewording. The number guard (compose.rephrase_is_safe) proves every figure survived; this
asks a second LLM call whether each figure still belongs to the same fact. A rewording that merged two sentences can
keep every number and still move "16 cases" from one fact to another (seen 8 Dec in the officials' brief).

Anything but a clear "same" (no key, an error, a rate limit, a doubt) counts as changed: the checked template is used.
"""
from . import llm

SYSTEM = """You compare an ORIGINAL text with a REWORDED version of it. Answer same=true only if the reworded text \
states exactly the same facts: every number, name and place attached to the same thing as in the original, nothing \
added, nothing dropped, no change to who should do what, and it must read as sensible, grammatical text. Differences \
of style, word order and sentence joins are fine. If a figure now describes a different thing, is used in a garbled \
way, or anything is added or dropped, answer same=false and name the problem."""
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["same", "problem"],
          "properties": {"same": {"type": "boolean"}, "problem": {"type": "string"}}}

last_problem: str | None = None      # what the last failed check found, for tests and the logs


def kept(original: str, reworded: str) -> bool:
    global last_problem
    if original.strip() == reworded.strip():
        return True
    got = llm.structured(SYSTEM, f"ORIGINAL:\n{original}\n\nREWORDED:\n{reworded}", SCHEMA)
    last_problem = None if got and got.get("same") is True else (got or {}).get("problem") or "no answer"
    return last_problem is None
