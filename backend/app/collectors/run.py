"""Collector CLI, used by hand and by the Windows scheduled task.

    python -m app.collectors.run master                 # UP mandi list from Agmarknet (no key)
    python -m app.collectors.run datagov                # today's UP prices (DATAGOV_API_KEY)
    python -m app.collectors.run ceda --from 2019-01-01 # history for the demo districts (CEDA_API_KEY)
"""
import argparse
import sys
from datetime import date

from .. import db
from ..config import settings
from . import agmarknet, ceda, datagov, geocode
from .http import make_client, redact


def cmd_master(con) -> int:
    with make_client() as client:
        rows = agmarknet.up_mandis(client)
    con.executemany(
        "INSERT INTO mandis (name, district, agmarknet_market_id, agmarknet_district_id) VALUES (?,?,?,?) "
        "ON CONFLICT (name) DO UPDATE SET district=excluded.district, "
        "agmarknet_market_id=excluded.agmarknet_market_id, agmarknet_district_id=excluded.agmarknet_district_id",
        [(r["name"], r["district"], r["agmarknet_market_id"], r["agmarknet_district_id"]) for r in rows])
    con.commit()
    print(f"UP mandis on Agmarknet: {len(rows)} across {len({r['district'] for r in rows})} districts")
    return len(rows)


def cmd_geocode(con) -> int:
    with make_client() as client:
        n = geocode.geocode_missing(con, client)
        moved = geocode.fix_far_mandis(con, client)
    left = con.execute("SELECT COUNT(*) FROM mandis WHERE lat IS NULL").fetchone()[0]
    print(f"geocoded {n} mandis; {left} still missing; {moved} moved back inside their district")
    return n + moved


def cmd_datagov(con) -> int:
    raw_dir = settings.data_dir / "raw" / "datagov" / date.today().isoformat()
    with make_client() as client:  # each page is stored as it arrives, so a late 429 keeps what we got
        rows = datagov.fetch(client, settings.datagov_api_key, raw_dir=raw_dir,
                             save=lambda page: db.upsert_prices(con, page))
    n = len(rows)
    days = sorted({r["date"] for r in rows})
    print(f"data.gov.in: {n} UP price rows for {', '.join(days) or 'no date'}; raw pages in {raw_dir}")
    return n


def cmd_ceda(con, start: date, end: date, crops, districts, quantities: bool) -> int:
    # raw responses double as the resume point: a rerun reuses them instead of spending the 40-an-hour quota
    client = ceda.CedaClient(settings.ceda_api_key, raw_dir=settings.data_dir / "raw" / "ceda")
    # store CEDA history under Agmarknet's mandi names, so it joins to coordinates and to data.gov.in rows
    names = {ceda.market_key(r["name"]): r["name"] for r in con.execute("SELECT name FROM mandis")}
    total = 0
    kinds = ("quantities",) if quantities else ("prices",)
    for kind, rows in ceda.backfill(client, start, end, crops, districts, kinds=kinds):
        for r in rows:
            r["market"] = names.get(ceda.market_key(r["market"]), r["market"])
        if kind == "prices":
            total += db.upsert_prices(con, rows)
        elif rows:
            con.executemany(
                "INSERT OR REPLACE INTO quantities (date, market, market_id, commodity, quantity, unit, source, pulled_at) "
                "VALUES (:date, :market, :market_id, :commodity, :quantity, :unit, :source, :pulled_at)", rows)
            con.commit()
    print(f"CEDA: {total} price rows stored")
    return total


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="python -m app.collectors.run")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("master")
    sub.add_parser("geocode")
    sub.add_parser("datagov")
    c = sub.add_parser("ceda")
    c.add_argument("--from", dest="start", type=date.fromisoformat, default=date(2019, 1, 1))
    # CEDA's data ended 30 Oct 2025 (checked 2 Dec 2026); pass --to if it starts updating again
    c.add_argument("--to", dest="end", type=date.fromisoformat, default=date(2025, 12, 31))
    c.add_argument("--crops", nargs="*", choices=list(ceda.COMMODITIES))
    c.add_argument("--districts", nargs="*")
    c.add_argument("--quantities", action="store_true", help="fetch arrivals instead of prices")
    args = p.parse_args(argv)

    con = db.connect()
    started = db.now_utc()
    try:
        if args.cmd == "master":
            n = cmd_master(con)
        elif args.cmd == "geocode":
            n = cmd_geocode(con)
        elif args.cmd == "datagov":
            n = cmd_datagov(con)
        else:
            n = cmd_ceda(con, args.start, args.end, args.crops, args.districts, args.quantities)
    except Exception as e:  # recorded in fetch_log so a failed scheduled run is visible later
        msg = redact(f"{type(e).__name__}: {e}")
        db.log_fetch(con, args.cmd, started, 0, "error", msg[:500])
        print(f"{args.cmd} failed: {msg}", file=sys.stderr)
        return 1
    db.log_fetch(con, args.cmd, started, n, "ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
