"""Freeze the local database into data/snapshot.db.gz for the Render deploy (snapshot mode). The Docker build unpacks
it; gzip keeps each daily commit near 7 MB instead of 50.

    python -m app.snapshot        (from backend/, after the daily pull)

The snapshot holds prices, mandis and cached geocodes/distances, so the deployed demo answers from one real, dated
day even if data.gov.in or the network is down. Advice and fetch logs and WhatsApp sessions are left out: they are local records.
"""
import gzip
import shutil
import sqlite3
from datetime import timedelta

from . import db
from .config import settings
from .engine.decide import today_ist
from .engine.lookup import COMMODITY_NAMES


def main() -> int:
    out = settings.data_dir / "snapshot.db"
    # a run cut off mid-build leaves a -journal; SQLite would "roll it back" into the next snapshot, so drop it too
    for stale in (out, out.with_name(out.name + "-journal")):
        stale.unlink(missing_ok=True)
    db.connect().execute("VACUUM INTO ?", (str(out),))
    snap = sqlite3.connect(out)
    snap.execute("DELETE FROM advice_log")
    snap.execute("DELETE FROM fetch_log")
    snap.execute("DELETE FROM wa_sessions")
    snap.execute("DELETE FROM wa_seen")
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
    snap.commit()
    snap.execute("VACUUM")
    latest = snap.execute("SELECT max(date) FROM prices WHERE source = 'datagov'").fetchone()[0]
    rows = snap.execute("SELECT count(*) FROM prices").fetchone()[0]
    snap.close()
    gz = out.with_name(out.name + ".gz")
    with out.open("rb") as f, gzip.open(gz, "wb", 9) as g:
        shutil.copyfileobj(f, g)
    print(f"wrote {gz} ({gz.stat().st_size / 1e6:.1f} MB; {out.stat().st_size / 1e6:.1f} MB unpacked, {rows} price rows, "
          f"latest live day {latest})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
