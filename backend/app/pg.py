"""The lasting database: Postgres at DATABASE_URL (Neon's free plan, Singapore), for what must survive Render's
restarts. The prices stay in the SQLite snapshot; only these tables live here."""
import psycopg

from .config import settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS my_mandi (           -- My Mandi on every phone (account.py)
    uid TEXT PRIMARY KEY,                       -- SHA-256 of the Google account ID; no name, no email
    data JSONB NOT NULL,
    updated TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS complaints (         -- a count for officials (complaint.py); never the farmer's words
    id BIGSERIAL PRIMARY KEY,
    day DATE NOT NULL,
    problem TEXT NOT NULL,
    place TEXT NOT NULL,                        -- centre | mandi | unknown
    district TEXT,
    channel TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS questions (          -- what farmers ask (questions.py): a count, never the words or who asked
    id BIGSERIAL PRIMARY KEY,
    day DATE NOT NULL,
    crop TEXT,
    district TEXT,
    kind TEXT NOT NULL,                         -- advice | msp
    channel TEXT NOT NULL,
    lang TEXT
);
CREATE TABLE IF NOT EXISTS slip_reports (       -- charges on a sale slip the farmer chose to share (slip.py): rates and
    id BIGSERIAL PRIMARY KEY,                   -- which checks failed; never the photo, a name, a phone or an amount
    day DATE NOT NULL,
    sale_day DATE,
    mandi TEXT NOT NULL,
    district TEXT,
    crop TEXT,
    commission_pct REAL,
    labour_per_qtl REAL,
    weighing_per_qtl REAL,
    rate_gap_rs REAL,                           -- the mandi's reported modal price minus the slip's rate
    flags TEXT[] NOT NULL                       -- checks that went against the farmer
);
"""
_ready = False


def enabled() -> bool:
    return bool(settings.database_url)


def connect() -> psycopg.Connection:
    """A connection per request (a few a day). prepare_threshold=None suits Neon's pooled (PgBouncer) address.
    Warm: 0.7-0.8 s from the laptop. Waking from Neon's sleep (after 5 idle minutes) took over 8 s once (8 Dec)."""
    global _ready
    con = psycopg.connect(settings.database_url, autocommit=True, connect_timeout=15, prepare_threshold=None)
    if not _ready:
        con.execute(SCHEMA)
        _ready = True
    return con
