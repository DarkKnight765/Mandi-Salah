"""Freeze the local database into data/snapshot.db for the Render deploy (snapshot mode).

    python -m app.snapshot        (from backend/, after the daily pull)

The snapshot holds prices, mandis and cached geocodes/distances, so the deployed demo answers from one real, dated
day even if data.gov.in or the network is down. Advice and fetch logs are left out: they are local audit records.
"""
import sqlite3
from datetime import timedelta

from . import db
from .config import settings
from .engine.decide import today_ist
from .engine.lookup import COMMODITY_NAMES


def main() -> int:
    out = settings.data_dir / "snapshot.db"
    out.unlink(missing_ok=True)
    db.connect().execute("VACUUM INTO ?", (str(out),))
    snap = sqlite3.connect(out)
    snap.execute("DELETE FROM advice_log")
    snap.execute("DELETE FROM fetch_log")
    # keep what the deployed app reads, so the file stays small enough to commit: the last month of every commodity
    # (dashboard, live lookup), and for the five crops the outlook covers only this season's window in past years
    # (the outlook looks +/-21 days around today plus a 14-day horizon; 45 days covers it). Refresh the snapshot daily
    # and the window moves with the calendar.
    ours = sorted({n for names in COMMODITY_NAMES.values() for n in names})
    today = today_ist()
    cutoff = (today - timedelta(days=31)).isoformat()
    doy = today.timetuple().tm_yday
    snap.execute(f"""DELETE FROM prices WHERE date < ? AND (commodity NOT IN ({','.join('?' * len(ours))})
                     OR min(abs(CAST(strftime('%j', date) AS INTEGER) - ?),
                            365 - abs(CAST(strftime('%j', date) AS INTEGER) - ?)) > 45)""",
                 [cutoff, *ours, doy, doy])
    snap.execute("DELETE FROM quantities")   # arrivals aren't used by the deployed app yet
    snap.commit()
    snap.execute("VACUUM")
    latest = snap.execute("SELECT max(date) FROM prices WHERE source = 'datagov'").fetchone()[0]
    rows = snap.execute("SELECT count(*) FROM prices").fetchone()[0]
    snap.close()
    print(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB, {rows} price rows, latest live day {latest})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
