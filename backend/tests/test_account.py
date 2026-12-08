import time

import httpx
from fastapi.testclient import TestClient

from app import account, main
from app.config import settings

CID = settings.google_client_id


def _google(monkeypatch, status=200, **claims):
    body = {"aud": CID, "iss": "https://accounts.google.com", "sub": "1234567890", "given_name": "Ram",
            "exp": str(int(time.time()) + 600), **claims}
    monkeypatch.setattr(account.httpx, "get", lambda url, params, timeout: httpx.Response(status, json=body))


def test_our_token_round_trips_and_refuses_forged_damaged_or_expired_ones(monkeypatch):
    monkeypatch.setattr(settings, "database_url", "postgresql://test")
    u = account.uid("1234567890")
    assert len(u) == 64 and "1234567890" not in u
    t = account.token_for(u)
    assert account.uid_from(t) == u
    other = account.uid("999")
    assert account.uid_from(t.replace(u, other)) is None                # someone else's ID under this signature
    assert account.uid_from(t[:-1] + ("0" if t[-1] != "0" else "1")) is None
    assert account.uid_from("") is None and account.uid_from("a.b.c") is None
    old = f"{u}.{int(time.time()) - 1}"
    assert account.uid_from(f"{old}.{account._sig(old)}") is None       # expired
    monkeypatch.setattr(settings, "database_url", "postgresql://other")
    assert account.uid_from(t) is None                                  # a new database address signs everyone out


def test_google_token_must_be_for_our_client_from_google_and_unexpired(monkeypatch):
    _google(monkeypatch)
    assert account.google_user("x" * 30)["sub"] == "1234567890"
    _google(monkeypatch, aud="someone-else.apps.googleusercontent.com")
    assert account.google_user("x" * 30) is None
    _google(monkeypatch, iss="https://evil.example")
    assert account.google_user("x" * 30) is None
    _google(monkeypatch, exp=str(int(time.time()) - 5))
    assert account.google_user("x" * 30) is None
    _google(monkeypatch, status=400)
    assert account.google_user("x" * 30) is None


def test_sign_in_save_load_and_erase(monkeypatch):
    store = {}
    monkeypatch.setattr(settings, "database_url", "postgresql://test")
    monkeypatch.setattr(account, "load", lambda u: store.get(u))
    monkeypatch.setattr(account, "save", lambda u, d: store.__setitem__(u, d))
    monkeypatch.setattr(account, "erase", lambda u: store.pop(u, None))
    _google(monkeypatch)
    api = TestClient(main.app)
    assert api.get("/api/me/config").json() == {"client_id": CID, "enabled": True}

    r = api.post("/api/me", json={"credential": "x" * 30}).json()
    assert r["name"] == "Ram" and r["data"] is None
    auth = {"Authorization": f"Bearer {r['token']}"}
    doc = {"mine": {"slots": {"crop": "paddy", "quantity": 40}, "place": "सीतापुर", "lang": "hi"}, "mineAt": 1, "past": []}
    assert api.put("/api/me", json={"data": doc}, headers=auth).json() == {"ok": True}
    assert list(store) == [account.uid("1234567890")]                  # only the hashed ID, and no name or email
    assert "Ram" not in str(store)
    assert api.get("/api/me", headers=auth).json() == {"data": doc}
    assert api.post("/api/me", json={"credential": "x" * 30}).json()["data"] == doc   # another phone signs in

    assert api.put("/api/me", json={"data": {"past": ["x" * 40_000]}}, headers=auth).status_code == 413
    assert api.get("/api/me").status_code == 401
    assert api.get("/api/me", headers={"Authorization": "Bearer nope"}).status_code == 401
    assert api.delete("/api/me", headers=auth).json() == {"ok": True}
    assert store == {}

    _google(monkeypatch, aud="someone-else")
    assert api.post("/api/me", json={"credential": "x" * 30}).status_code == 401

    def down(*a, **k):
        raise httpx.ConnectError("no network")
    monkeypatch.setattr(account.httpx, "get", down)
    assert api.post("/api/me", json={"credential": "x" * 30}).status_code == 503


def test_without_a_database_sign_in_is_off(monkeypatch):
    monkeypatch.setattr(settings, "database_url", "")
    api = TestClient(main.app)
    assert api.get("/api/me/config").json()["enabled"] is False
    assert api.post("/api/me", json={"credential": "x" * 30}).status_code == 503
    assert api.get("/api/me", headers={"Authorization": "Bearer a.1.b"}).status_code == 503


def test_followed_crops_survive_older_clients_and_concurrent_removal():
    old = {"watches": [{"crop": "paddy", "updated": 3, "removed": True}]}
    assert account.merge_watch_preferences(old, {"past": []}) == {**old, "past": []}
    current = account.merge_watch_preferences(old, {"watches": [
        {"crop": "paddy", "updated": 1}, {"crop": "potato", "updated": 4}]})
    assert current["watches"] == [old["watches"][0], {"crop": "potato", "updated": 4}]


def test_sales_and_followed_crops_sync_together_across_client_versions():
    kept = {"id": "kept", "at": "2026-12-07", "saved": 5}
    additional = {"id": "new", "at": "2026-12-08", "saved": 8}
    removed = {"id": "removed", "at": "2026-12-08", "saved": 7}
    watch = {"crop": "potato", "updated": 5, "removed": True}
    stored = {"sales": [kept, removed], "watches": [watch]}
    sales_client = {"sales": [additional, kept], "gone": ["removed"]}
    combined = account.merge_account_data(stored, sales_client)
    assert combined == {"sales": [additional, kept], "gone": ["removed"], "watches": [watch]}
    assert account.merge_account_data(combined, {"past": []}) == {**combined, "past": []}
    stale_copy = {"sales": [kept, removed], "watches": [{"crop": "potato", "updated": 1}]}
    assert account.merge_account_data(combined, stale_copy) == combined
