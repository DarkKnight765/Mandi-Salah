import json

import httpx

from app import rule_watch as rw
from app.engine import rules

MSP = rules.load("msp")


def page(text: str) -> str:
    return f'<div class="innner-page-main-about-us-content-right-part"><p>{text}</p></div><div id="PdfDiv"></div>'


def test_lists_titles_and_text():
    allrel = ("<h3>Ministry of Agriculture</h3><li><a title='x' href='/PressReleseDetail.aspx?PRID=111' target=\"_self\">"
              "Cabinet approves Minimum Support Prices (MSP) for Rabi Crops </a><span>Posted on: 01 Oct 2026</li>")
    rss = "<item><title>धान की ख़रीद 1 करोड़ टन के पार</title><link>https://pib.gov.in/PressReleaseIframePage.aspx?PRID=222</link></item>"
    got = rw.listed(allrel + rss)
    assert got == {"111": "Cabinet approves Minimum Support Prices (MSP) for Rabi Crops",
                   "222": "धान की ख़रीद 1 करोड़ टन के पार"}
    assert all(rw.about_msp(t) for t in got.values())
    assert not rw.about_msp("Defence Ministry signs procurement contract for radars")
    assert not rw.about_msp("Cabinet approves new railway line")
    assert not rw.about_msp("प्रधानमंत्री ने रक्षा खरीद की समीक्षा की")      # धान inside प्रधानमंत्री is not paddy
    assert rw.about_msp("गेहूं की खरीदी 1 अप्रैल से")
    # a table keeps its rows apart; figures are checked as whole numbers
    text = rw.body(page("<table><tr><td>Paddy Common</td><td>2441</td><td>2,369</td></tr><tr><td>Bajra</td><td>२९००</td></tr></table>"))
    assert text.splitlines() == ["Paddy Common | 2441 | 2,369", "Bajra | 2900"]
    assert rw.written(2441, text) and rw.written(2369, text) and rw.written(2900, text)
    assert not rw.written(441, text) and not rw.written(244, text)
    assert rw.body("<html>a new layout</html>") is None
    assert rw.body('<div class="innner-page-main-about-us-content-right-part">no end marker</div>') is None


def test_judge_against_our_rules():
    text = "Paddy Common 2441 Grade A 2461 Wheat 2700 2610 Ragi 5205 Maize 2500"
    j = lambda name, n, season: (rw.judge({"name": name, "msp_rs": n, "season": season}, MSP, text) or {}).get("verdict")
    assert j("Paddy Grade A", 2461, "KMS 2026-27") == "match"      # any of the crop's figures; no variety needed
    assert j("Maize", 2500, "KMS 2026-27") == "differs"
    assert j("Wheat", 2700, "RMS 2028-29") == "newer_season"
    assert j("Wheat", 2610, "RMS 2026-27") == "older_season"
    assert j("Ragi", 5205, "KMS 2026-27") == "not_in_rules"
    assert j("Paddy Common", 9999, "KMS 2026-27") is None             # not written in the release: dropped


def test_run_checks_cited_figures_and_reads_a_new_release_once(tmp_path):
    cited = rw.cited(MSP)
    assert {"2260618", "2316941"} <= set(cited)                       # Kharif and Rabi releases msp.yaml cites
    dropped = cited["2260618"][0]                                     # pretend the government corrected this one
    pages = {p: page(" ".join(f"{c} {n}" for c, _, n in figs if (c, _, n) != dropped)) for p, figs in cited.items()}
    pages["999"] = page("Paddy Common 2441 and Paddy Grade A 2475 for KMS 2026-27")
    lists = ("<li><a href='/PressReleseDetail.aspx?PRID=999' target=\"_self\">Revised MSP for paddy</a></li>"
             "<li><a href='/PressReleseDetail.aspx?PRID=998' target=\"_self\">New railway line</a></li>")

    def serve(req: httpx.Request) -> httpx.Response:
        prid = req.url.params.get("PRID")
        return httpx.Response(200, text=pages[prid] if prid else lists)

    calls = []

    def read(text, msp):
        calls.append(text)
        return [{"name": "Paddy Common", "msp_rs": 2441, "season": "KMS 2026-27"},
                {"name": "Paddy Grade A", "msp_rs": 2475, "season": "KMS 2026-27"},
                {"name": "Paddy Grade A", "msp_rs": 2500, "season": "KMS 2026-27"}]    # not in the text

    client = httpx.Client(transport=httpx.MockTransport(serve))
    path = tmp_path / "rule_watch.json"
    rep = rw.run(client, read, path)
    missing = [m for c in rep["cited"] for m in c.get("missing", [])]
    assert missing == [{"crop": dropped[0], "variety": dropped[1], "msp": dropped[2]}]
    [new] = rep["new"]
    assert new["prid"] == "999" and new["fresh"] and new["not_in_text"] == 1
    assert [f["verdict"] for f in new["figures"]] == ["match", "differs"]
    lines = rw.summary(rep)
    assert any("no longer written" in ln for ln in lines) and any("1 to update" in ln for ln in lines)
    assert json.loads(path.read_text("utf-8"))["new"][0]["prid"] == "999"

    rep2 = rw.run(client, read, path)                                 # the next evening: not read again
    assert len(calls) == 1 and not rep2["new"][0]["fresh"]
