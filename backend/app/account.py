"""Google sign-in for My Mandi, so the saved crop, load, place and past answers follow the farmer to another phone.

Google's ID token is checked once, at sign-in: Google's tokeninfo endpoint checks the signature and expiry, and we
check that it was issued by Google for our client. The phone then holds our own signed token for 30 days. The database
(Postgres at DATABASE_URL) keeps a one-way hash of the Google account ID and the My Mandi data, nothing else: no name,
no email. Deleting removes the row.
"""
import hashlib
import hmac
import json
import time

import httpx
import psycopg

from .config import settings

DAYS = 30
MAX_BYTES = 32_000   # My Mandi plus 20 past answers is about 4 KB
ISSUERS = {"accounts.google.com", "https://accounts.google.com"}
_ready = False


def enabled() -> bool:
    return bool(settings.database_url and settings.google_client_id)


def google_user(credential: str) -> dict | None:
    """Google's claims for an ID token from the sign-in button, or None if it isn't a valid one for us.
    A network failure raises httpx.HTTPError (the caller answers 503)."""
    r = httpx.get("https://oauth2.googleapis.com/tokeninfo", params={"id_token": credential}, timeout=8)
    if r.status_code != 200:
        return None
    c = r.json()
    if c.get("aud") != settings.google_client_id or c.get("iss") not in ISSUERS or not c.get("sub") \
            or int(c.get("exp") or 0) < time.time():
        return None
    return c


def uid(sub: str) -> str:
    """What the database keys on: a one-way hash of the Google account ID."""
    return hashlib.sha256(f"mandi-salah:{sub}".encode()).hexdigest()


def _sig(body: str) -> str:
    # keyed by the database's own secret address, so there is no extra secret to keep; a new address signs everyone out
    key = hashlib.sha256(b"mandi-salah-session:" + settings.database_url.encode()).digest()
    return hmac.new(key, body.encode(), hashlib.sha256).hexdigest()


def token_for(u: str) -> str:
    body = f"{u}.{int(time.time()) + DAYS * 86400}"
    return f"{body}.{_sig(body)}"


def uid_from(token: str) -> str | None:
    """The hashed account ID in one of our tokens, or None if it is forged, damaged or expired."""
    parts = token.split(".")
    if len(parts) != 3 or not parts[1].isdigit():
        return None
    u, exp, sig = parts
    if not hmac.compare_digest(sig, _sig(f"{u}.{exp}")) or int(exp) < time.time():
        return None
    return u


def _db() -> psycopg.Connection:
    global _ready
    # a connection per request: a few a day. prepare_threshold=None suits Neon's pooled (PgBouncer) address
    con = psycopg.connect(settings.database_url, autocommit=True, connect_timeout=8, prepare_threshold=None)
    if not _ready:
        con.execute("CREATE TABLE IF NOT EXISTS my_mandi (uid TEXT PRIMARY KEY, data JSONB NOT NULL, "
                    "updated TIMESTAMPTZ NOT NULL DEFAULT now())")
        _ready = True
    return con


def load(u: str) -> dict | None:
    with _db() as con:
        row = con.execute("SELECT data FROM my_mandi WHERE uid = %s", (u,)).fetchone()
    return row[0] if row else None


def save(u: str, data: dict) -> None:
    with _db() as con:
        con.execute("INSERT INTO my_mandi (uid, data) VALUES (%s, %s::jsonb) ON CONFLICT (uid) "
                    "DO UPDATE SET data = excluded.data, updated = now()", (u, json.dumps(data, ensure_ascii=False)))


def erase(u: str) -> None:
    with _db() as con:
        con.execute("DELETE FROM my_mandi WHERE uid = %s", (u,))
