"""SQLite storage. One file, WAL mode; the schema is created on first connect."""
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from .config import settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS prices (
    date        TEXT NOT NULL,              -- ISO yyyy-mm-dd, the trading day
    state       TEXT,
    district    TEXT,
    market      TEXT NOT NULL,
    market_id   INTEGER,                    -- CEDA market id when known
    commodity   TEXT NOT NULL,
    variety     TEXT NOT NULL DEFAULT '',
    grade       TEXT NOT NULL DEFAULT '',
    min_price   REAL,                       -- Rs per quintal
    max_price   REAL,
    modal_price REAL,
    source      TEXT NOT NULL,              -- datagov | ceda
    pulled_at   TEXT NOT NULL,
    PRIMARY KEY (date, market, commodity, variety, grade, source)
);
CREATE INDEX IF NOT EXISTS prices_lookup ON prices (commodity, market, date);

CREATE TABLE IF NOT EXISTS quantities (
    date        TEXT NOT NULL,
    market      TEXT NOT NULL,
    market_id   INTEGER,
    commodity   TEXT NOT NULL,
    quantity    REAL,                       -- raw value as published; unit recorded below
    unit        TEXT NOT NULL,
    source      TEXT NOT NULL,
    pulled_at   TEXT NOT NULL,
    PRIMARY KEY (date, market, commodity, source)
);

CREATE TABLE IF NOT EXISTS mandis (
    name        TEXT PRIMARY KEY,           -- Agmarknet market name
    district    TEXT,
    agmarknet_market_id  INTEGER,
    agmarknet_district_id INTEGER,
    lat         REAL,
    lon         REAL,
    geocode_source TEXT
);

CREATE TABLE IF NOT EXISTS places (            -- geocoded farmer locations (villages, districts)
    query       TEXT PRIMARY KEY,
    lat         REAL NOT NULL,
    lon         REAL NOT NULL,
    how         TEXT NOT NULL,
    fetched_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS road_km (           -- OSRM road distance from a rounded origin to a mandi
    origin      TEXT NOT NULL,                 -- 'lat,lon' rounded to 3 decimals (~100 m)
    market      TEXT NOT NULL,
    km          REAL NOT NULL,
    fetched_at  TEXT NOT NULL,
    PRIMARY KEY (origin, market)
);

CREATE TABLE IF NOT EXISTS fetch_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    source      TEXT NOT NULL,
    started_at  TEXT NOT NULL,
    finished_at TEXT,
    rows        INTEGER,
    status      TEXT,
    note        TEXT
);

CREATE TABLE IF NOT EXISTS advice_log (
    id          TEXT PRIMARY KEY,
    ts          TEXT NOT NULL,
    channel     TEXT,
    farmer_query TEXT,
    slots_json  TEXT,
    recommendation_json TEXT,
    model_version TEXT
);

CREATE TABLE IF NOT EXISTS wa_sessions (       -- WhatsApp conversation memory, so a farmer can answer in pieces
    who         TEXT PRIMARY KEY,              -- keyed HMAC of the phone number; the number itself is never stored
    slots_json  TEXT NOT NULL,
    lat         REAL,                          -- shared location, if any
    lon         REAL,
    updated     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wa_seen (           -- message ids already answered (Meta re-delivers on slow replies)
    id          TEXT PRIMARY KEY,
    ts          TEXT NOT NULL
);
"""


def now_utc() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def connect(path: Path | None = None) -> sqlite3.Connection:
    path = Path(path or settings.db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(path, timeout=30)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL")
    con.executescript(SCHEMA)
    return con


PRICE_COLS = ("date", "state", "district", "market", "market_id", "commodity", "variety", "grade",
              "min_price", "max_price", "modal_price", "source", "pulled_at")


def upsert_prices(con: sqlite3.Connection, rows: list[dict]) -> int:
    """Insert or update by primary key, so re-running a pull never duplicates rows."""
    if not rows:
        return 0
    sql = (f"INSERT INTO prices ({', '.join(PRICE_COLS)}) VALUES ({', '.join('?' * len(PRICE_COLS))}) "
           "ON CONFLICT (date, market, commodity, variety, grade, source) DO UPDATE SET "
           "min_price=excluded.min_price, max_price=excluded.max_price, modal_price=excluded.modal_price, "
           "state=excluded.state, district=excluded.district, market_id=excluded.market_id, "
           "pulled_at=excluded.pulled_at")
    con.executemany(sql, [tuple(r.get(c) for c in PRICE_COLS) for r in rows])
    con.commit()
    return len(rows)


def log_fetch(con: sqlite3.Connection, source: str, started_at: str, rows: int, status: str, note: str = "") -> None:
    con.execute("INSERT INTO fetch_log (source, started_at, finished_at, rows, status, note) VALUES (?,?,?,?,?,?)",
                (source, started_at, now_utc(), rows, status, note))
    con.commit()
