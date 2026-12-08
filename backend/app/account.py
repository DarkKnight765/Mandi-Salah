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

from . import pg
from .config import settings

DAYS = 30
MAX_BYTES = 32_000   # includes up to 50 recorded sales and 20 past answers
ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


def enabled() -> bool:
    return pg.enabled() and bool(settings.google_client_id)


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


def load(u: str) -> dict | None:
    with pg.connect() as con:
        row = con.execute("SELECT data FROM my_mandi WHERE uid = %s", (u,)).fetchone()
    return row[0] if row else None


def merge_watch_preferences(stored: dict, incoming: dict) -> dict:
    """An old client or concurrent device writing its profile must preserve other followed crops and removals."""
    if "watches" not in stored and "watches" not in incoming:
        return incoming
    latest = {}
    for doc in (stored, incoming):
        watches = doc.get("watches")
        for item in watches if isinstance(watches, list) else []:
            if not isinstance(item, dict) or not isinstance(item.get("crop"), str):
                continue
            stamp = item.get("updated")
            if isinstance(stamp, (int, float)) and stamp >= latest.get(item["crop"], {}).get("updated", -1):
                latest[item["crop"]] = item
    return {**incoming, "watches": list(latest.values())}


def merge_account_data(stored: dict, incoming: dict) -> dict:
    """Keep sales and their removals when another phone saves an older copy of the profile."""
    profile = merge_watch_preferences(stored, incoming)
    if not any(key in doc for doc in (stored, incoming) for key in ("sales", "gone")):
        return profile

    removed = {}
    sales = {}
    for doc in (incoming, stored):
        gone = doc.get("gone")
        if isinstance(gone, list):
            removed.update((sale_id, None) for sale_id in gone if isinstance(sale_id, str))
        rows = doc.get("sales")
        if isinstance(rows, list):
            for sale in rows:
                if isinstance(sale, dict) and isinstance(sale.get("id"), str) and isinstance(sale.get("at"), str):
                    sales.setdefault(sale["id"], sale)
    remaining = [sale for sale_id, sale in sales.items() if sale_id not in removed]
    remaining.sort(key=lambda s: (s["at"], s["saved"] if isinstance(s.get("saved"), (int, float)) else 0), reverse=True)
    return {**profile, "sales": remaining[:50], "gone": list(removed)[:100]}


def save(u: str, data: dict) -> None:
    with pg.connect() as con, con.transaction():
        con.execute("INSERT INTO my_mandi (uid, data) VALUES (%s, '{}'::jsonb) ON CONFLICT (uid) DO NOTHING", (u,))
        stored = con.execute("SELECT data FROM my_mandi WHERE uid = %s FOR UPDATE", (u,)).fetchone()[0]
        merged = json.dumps(merge_account_data(stored, data), ensure_ascii=False)
        if len(merged.encode()) > MAX_BYTES:
            raise ValueError("too much to save")
        con.execute("UPDATE my_mandi SET data=%s::jsonb, updated=now() WHERE uid=%s", (merged, u))


def erase(u: str) -> None:
    with pg.connect() as con:
        con.execute("DELETE FROM my_mandi WHERE uid = %s", (u,))
