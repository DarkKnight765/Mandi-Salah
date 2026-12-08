"""Rule watcher, run each evening by scripts/collect_daily.cmd: is the MSP table in data/rules/msp.yaml still what the
government says? It never changes a rule; it reports, in data/rule_watch.json and the collector's log.
1. Every PIB release msp.yaml cites is read again, and each figure we take from it must still be written there
   (code only), so a figure corrected after the fact is caught.
2. PIB Delhi's releases this month, and the latest in its English and Hindi feeds, are scanned by title for MSP or
   crop-buying news. A new one is read once: the LLM copies its MSP figures into fixed fields (the crop from our
   list), code keeps only figures written in the text and compares each with msp.yaml: match, differs, a newer
   season (time to update the rules) or a crop we have no MSP for.
   python -m app.rule_watch"""
import html
import json
import re
import sys
import unicodedata
from datetime import datetime, timedelta, timezone

import httpx

from . import crops
from .collectors.http import make_client, request_with_retry
from .config import settings
from .engine import rules
from .language import llm

PIB = "https://pib.gov.in"
LISTS = [f"{PIB}/AllRelease.aspx?reg=3&lang=1", f"{PIB}/AllRelease.aspx?reg=3&lang=2",     # this month, by ministry
         f"{PIB}/RssMain.aspx?ModId=6&reg=3&lang=1", f"{PIB}/RssMain.aspx?ModId=6&reg=3&lang=2"]   # the latest 20
PAGE = PIB + "/PressReleaseIframePage.aspx?PRID={}"
MSP_WORDS = ["msp", "minimum support price", "न्यूनतम समर्थन मूल्य", "एमएसपी"]
BUY_WORDS = ["procure", "खरीद", "उपार्जन"]
CROP_WORDS = ["kharif", "rabi", "paddy", "wheat", "pulses", "oilseed", "crop", "farmer", "खरीफ", "रबी", "धान", "गेहूं",
              "गेहूँ", "दलहन", "तिलहन", "फसल", "किसान"]
DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
SYSTEM = ("You copy Minimum Support Price figures from an Indian government press release into fields. Copy only the "
          "figures the text prints as a crop's MSP in rupees per quintal: never costs, increases, margins or totals. "
          "name: the crop as printed, with the crop's name added to a variety's row (such as 'Paddy Grade A' or "
          "'Cotton Long Staple'). season: as written, such as 'KMS 2026-27' or 'RMS 2027-28'. A release "
          "with no MSP figures gives an empty list. In PIB's MSP tables a crop's row starts with the MSP for the season "
          "announced; the later cells are the cost of production, the margin, earlier seasons' MSP and the increases.")


def plain(s: str) -> str:
    """Lower case, Devanagari nukta dropped (ख़रीद = खरीद), digits as 0-9."""
    return unicodedata.normalize("NFD", s.lower()).replace("़", "").translate(DIGITS)


def about_msp(title: str) -> bool:
    t = plain(title)
    # each word must start a word: धान (paddy) sits inside प्रधानमंत्री (Prime Minister); endings may follow (खरीदी)
    has = lambda ws: any(re.search(rf"(?<!\w){re.escape(w)}", t) for w in ws)
    return has(MSP_WORDS) or (has(BUY_WORDS) and has(CROP_WORDS))


def listed(page: str) -> dict[str, str]:
    """PRID -> title, from PIB's all-releases page or one of its RSS feeds."""
    clean = lambda s: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()
    out = {p: clean(t) for p, t in re.findall(r"PRID=(\d+)'[^>]*>(.*?)</a>", page, re.S)}
    out.update({p: clean(t) for t, p in re.findall(r"<title>(.*?)</title>\s*<link>[^<]*PRID=(\d+)", page, re.S)})
    return out


def body(page: str) -> str | None:
    """A release's own text; None if PIB's page layout changed and the watcher can no longer read it."""
    i = page.find("innner-page-main-about-us-content-right-part")      # PIB's own spelling
    k = page.find('id="PdfDiv"', i)
    if i < 0 or k < 0:
        return None
    j = page.rfind("<", 0, k)                                           # the start of that div's tag
    part = re.sub(r"</t[dh]>", " | ", page[page.find(">", i) + 1:j])        # keep a table's cells and rows apart
    text = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"</tr>", "\n", part))).translate(DIGITS)
    return "\n".join(r for r in (re.sub(r"\s+", " ", ln).strip(" |") for ln in text.split("\n")) if r)


def written(n: int, text: str) -> bool:
    """The figure appears in the text as a number of its own (2441 or 2,441; not inside 12441)."""
    return any(re.search(rf"(?<![\d,]){re.escape(s)}(?!,?\d)", text) for s in {str(n), f"{n:,}"})


def cited(msp: dict) -> dict[str, list[tuple]]:
    """PRID -> [(crop, variety, figure)] for every figure msp.yaml takes from a PIB release."""
    out: dict[str, list[tuple]] = {}
    for crop, c in msp["crops"].items():
        src = " ".join(str(c.get(k, "")) for k in ("source", "source_url", "source_url_2"))
        for prid in sorted(set(re.findall(r"PRID[=\s]*(\d{6,8})", src))):
            out.setdefault(prid, []).extend((crop, v, n) for v, n in (c.get("msp") or {}).items())
    return out


def extract(text: str, msp: dict) -> list[dict] | None:
    """The LLM's copy of the release's MSP figures: the printed name, not a crop key (None when no LLM answered).
    Code maps the name with the crop catalogue's words (gpt-oss-20b put five of our crops under "other" when asked
    for keys, and Groq refuses a whole reply that strays from an enum)."""
    item = {"type": "object", "additionalProperties": False, "required": ["name", "msp_rs", "season"],
            "properties": {"name": {"type": "string"}, "msp_rs": {"type": "integer"}, "season": {"type": "string"}}}
    got = llm.structured(SYSTEM, text[:12000], {"type": "object", "additionalProperties": False, "required": ["figures"],
                                                "properties": {"figures": {"type": "array", "items": item}}})
    return got["figures"] if isinstance(got, dict) and isinstance(got.get("figures"), list) else None


def judge(f: dict, msp: dict, text: str) -> dict | None:
    """One copied figure against msp.yaml; None when the figure is not written in the release. A figure equal to any
    of the crop's MSPs is a match, so paddy common and grade A need no variety from the model."""
    n = f.get("msp_rs")
    if not isinstance(n, int) or not written(n, text):
        return None
    crop = crops.find_crop(str(f.get("name") or "").lower())
    rule = msp["crops"].get(crop) or {}
    ours = sorted(set((rule.get("msp") or {}).values()))
    if not ours:
        return {**f, "crop": crop, "verdict": "not_in_rules"}
    year = lambda s: int(m.group()) if (m := re.search(r"20\d\d", s or "")) else None
    theirs, mine = year(f.get("season")), year(rule.get("season"))
    verdict = ("newer_season" if theirs > mine else "older_season") if theirs and mine and theirs != mine \
        else "match" if n in ours else "differs"
    return {**f, "crop": crop, "ours": ours, "our_season": rule.get("season"), "verdict": verdict}


def run(client: httpx.Client | None = None, read=extract, path=None) -> dict:
    path = path or settings.data_dir / "rule_watch.json"
    msp = rules.load("msp")
    old = json.loads(path.read_text("utf-8")) if path.exists() else {}
    known = {r["prid"]: {**r, "fresh": False} for r in old.get("new", [])}     # fresh: first read this evening
    c = client or make_client(20)
    now = datetime.now(timezone(timedelta(hours=5, minutes=30)))
    rep = {"checked": now.isoformat(timespec="seconds"), "cited": [], "new": [], "errors": [], "scanned": 0}

    def text(prid: str) -> str | None:
        try:
            return body(request_with_retry(c, "GET", PAGE.format(prid), max_retries=2, follow_redirects=True).text)
        except httpx.HTTPError as e:
            rep["errors"].append(f"PRID {prid}: {type(e).__name__}")
            return None

    sources = cited(msp)
    for prid, figs in sources.items():
        t = text(prid)
        rep["cited"].append({"prid": prid, "url": PAGE.format(prid), "figures": len(figs)} | (
            {"error": "could not read the release"} if t is None else
            {"missing": [{"crop": cr, "variety": v, "msp": n} for cr, v, n in figs if not written(n, t)]}))

    found: dict[str, str] = {}
    for u in LISTS:
        try:
            found |= listed(request_with_retry(c, "GET", u, max_retries=2, follow_redirects=True).text)
        except httpx.HTTPError as e:
            rep["errors"].append(f"{u}: {type(e).__name__}")
    rep["scanned"] = len(found)
    for prid, title in found.items():
        if prid in sources or known.get(prid, {}).get("read_by") or not about_msp(title):
            continue                    # read once; a release the LLM couldn't read is tried again next evening
        t = text(prid)
        figs = read(t, msp) if t else None
        kept = [j for f in figs or [] if (j := judge(f, msp, t))]
        known[prid] = {"prid": prid, "title": title, "url": PAGE.format(prid),
                       "first_seen": known.get(prid, {}).get("first_seen", now.date().isoformat()),
                       "read_by": llm.model_name() if figs is not None else None,
                       "figures": kept, "not_in_text": len(figs or []) - len(kept), "fresh": True}
    rep["new"] = sorted(known.values(), key=lambda r: (r["first_seen"], r["prid"]), reverse=True)[:100]
    path.write_text(json.dumps(rep, ensure_ascii=False, indent=1), "utf-8")
    return rep


def summary(rep: dict) -> list[str]:
    """The lines for the collector's log: anything that needs a person comes first."""
    out = []
    for c in rep["cited"]:
        if "error" in c:
            out.append(f"CHECK: could not read cited release PRID {c['prid']} ({c['url']})")
        for m in c.get("missing", []):
            out.append(f"CHECK: {m['crop']} {m['variety']} {m['msp']} is no longer written in PRID {c['prid']} ({c['url']})")
    for r in rep["new"]:
        if not r["fresh"]:
            continue
        flags = [f"{f['name']} {f['msp_rs']} ({f['season']}; ours {f['ours']}, {f['our_season']})"
                 for f in r["figures"] if f["verdict"] in ("differs", "newer_season")]
        head = "CHECK" if flags or r["read_by"] is None else "seen"
        out.append(f"{head}: new release PRID {r['prid']} \"{r['title'][:90]}\" {r['url']}"
                   + (" - not read by the LLM; read it" if r["read_by"] is None else
                      f" - {len(r['figures'])} MSP figures, {len(flags)} to update" + (": " + "; ".join(flags) if flags else "")))
    ok = sum(c["figures"] - len(c.get("missing", [])) for c in rep["cited"] if "error" not in c)
    total = sum(c["figures"] for c in rep["cited"])
    out.append(f"rule watch {rep['checked']}: {ok} of {total} cited MSP figures still in {len(rep['cited'])} PIB "
               f"releases; {rep['scanned']} releases scanned, {sum(r['fresh'] for r in rep['new'])} new about MSP or buying"
               + (f"; errors: {', '.join(rep['errors'])}" if rep["errors"] else ""))
    return out


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    print("\n".join(summary(run())))
