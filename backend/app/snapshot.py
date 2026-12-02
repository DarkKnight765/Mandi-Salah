"""Freeze the local database into data/snapshot.db for the Render deploy (snapshot mode).

    python -m app.snapshot        (from backend/, after the daily pull)

The snapshot holds prices, mandis and cached geocodes/distances, so the deployed demo answers from one real, dated
day even if data.gov.in or the network is down. Advice and fetch logs are left out: they are local audit records.
"""
import sqlite3

from . import db
from .config import settings


def main() -> int:
    out = settings.data_dir / "snapshot.db"
    out.unlink(missing_ok=True)
    db.connect().execute("VACUUM INTO ?", (str(out),))
    snap = sqlite3.connect(out)
    snap.execute("DELETE FROM advice_log")
    snap.execute("DELETE FROM fetch_log")
    snap.commit()
    snap.execute("VACUUM")
    latest = snap.execute("SELECT max(date) FROM prices WHERE source = 'datagov'").fetchone()[0]
    rows = snap.execute("SELECT count(*) FROM prices").fetchone()[0]
    snap.close()
    print(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB, {rows} price rows, latest live day {latest})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
