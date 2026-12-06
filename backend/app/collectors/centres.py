"""UP government purchase centres (paddy, maize, bajra, jowar) from UP Food & Civil Supplies' public eproc report.

The report needs no login or captcha: a district list per crop, then one page per district listing every centre with
its agency, block and coordinates. We keep where a centre is and who runs it, never the in-charge's name or mobile
(personal data; the toll-free helpline is the contact we give). Raw pages stay under data/raw/eproc.
"""
import base64
import csv
import gzip
import html
import re
from pathlib import Path
from urllib.parse import quote

from .http import request_with_retry

BASE = "https://eproc.up.gov.in/Paddy2324/Uparjan/Mukhyalay/PublicReport/"
YEAR = 15                                                 # the report's code for marketing year 2026-27
CROPS = {"paddy": 1, "bajra": 3, "maize": 4, "jowar": 5}  # eproc crop codes (wheat, 2, opens in spring)
FIELDS = ["crop", "agency", "name", "kind", "tehsil", "block", "location", "place", "lat", "lon", "address"]
# column positions on the centre page: 1 agency, 2 centre, 3 type, 4 tehsil, 6 block, 9 location, 10 place,
# 12 lat, 13 lon, 14 address (7 in-charge, 8 designation and 11 mobile are skipped)
COLS = {"agency": 1, "name": 2, "kind": 3, "tehsil": 4, "block": 6, "location": 9, "place": 10, "lat": 12, "lon": 13,
        "address": 14}
ABBR = re.compile(r"(?<=[ऀ-ॿ])[0०]")
UP_BOX = (23.8, 30.5, 77.0, 84.7)                         # lat/lon bounds of UP: drops blank or slipped coordinates


def _url(page: str, code: str) -> str:
    return f"{BASE}{page}?Dcode={quote(base64.b64encode(code.encode()).decode())}"


def _get(client, url: str, raw: Path) -> str:
    if raw.exists():                                      # a rerun reuses what it already fetched
        return raw.read_text(encoding="utf-8")
    r = request_with_retry(client, "GET", url)
    r.raise_for_status()
    raw.parent.mkdir(parents=True, exist_ok=True)
    raw.write_text(r.text, encoding="utf-8")
    return r.text


def district_codes(page: str) -> list[str]:
    """The 'all centres' link of each district on a crop's district list (column 8: every agency, every type)."""
    out = []
    for m in re.findall(r"Dcode=([A-Za-z0-9%+/=]+)", page):
        try:
            code = base64.b64decode(m.replace("%3d", "=").replace("%3D", "=")).decode()
        except ValueError:
            continue
        if re.fullmatch(rf"\d+_{YEAR}_\d_0_\d+_0_E", code) and code not in out:
            out.append(code)
    return out


def parse_centres(page: str, crop: str) -> list[dict]:
    rows = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        c = [html.unescape(re.sub(r"<[^>]+>", "", td)).strip()
             for td in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if len(c) != 15 or not c[0].isdigit() or c[1] == "2":    # data rows only, not the 1..15 column numbers
            continue
        # "बी0 पेक्स लि0": a zero after a Hindi letter is an abbreviation mark; as ॰ it isn't read out as "zero"
        row = {"crop": crop, **{k: ABBR.sub("॰", " ".join(c[i].split())) for k, i in COLS.items()}}
        try:
            lat, lon = float(row["lat"]), float(row["lon"])
        except ValueError:
            continue
        if UP_BOX[0] <= lat <= UP_BOX[1] and UP_BOX[2] <= lon <= UP_BOX[3]:
            rows.append({**row, "lat": round(lat, 5), "lon": round(lon, 5)})
    return rows


def fetch(client, raw_dir: Path, crops=CROPS) -> list[dict]:
    rows = []
    for crop, n in ((c, CROPS[c]) for c in crops):
        listing = _get(client, _url("CenterCountRepeat_District.aspx", f"0_{YEAR}_{n}"), raw_dir / crop / "districts.html")
        for code in district_codes(listing):
            page = _get(client, _url("CenterCountReport_Center.aspx", code), raw_dir / crop / f"{code}.html")
            rows += parse_centres(page, crop)
    return rows


def write_csv(rows: list[dict], path: Path) -> None:
    """Gzipped (Devanagari CSV: 1.9 MB plain, 0.18 MB packed); it ships in the repo, not in the price snapshot."""
    with gzip.open(path, "wt", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, FIELDS)
        w.writeheader()
        w.writerows(sorted(rows, key=lambda r: (r["crop"], r["lat"], r["lon"], r["name"])))
