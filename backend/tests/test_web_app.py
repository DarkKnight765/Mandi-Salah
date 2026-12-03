"""The API serves the built web app on the same address: files, the app's own routes, and nothing outside dist."""
from fastapi.testclient import TestClient

from app import main


def test_serves_files_falls_back_to_index_and_stays_inside_dist(tmp_path, monkeypatch):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<html>app</html>")
    (dist / "assets" / "a.js").write_text("js")
    (tmp_path / "secret.txt").write_text("no")
    monkeypatch.setattr(main, "DIST", dist.resolve())
    api = TestClient(main.app)
    assert api.get("/").text == "<html>app</html>"
    assert api.get("/assets/a.js").text == "js"
    assert api.get("/answer/abc123").text == "<html>app</html>"          # the app's router takes it from here
    assert api.get("/..%2Fsecret.txt").text == "<html>app</html>"        # never a file outside dist
    assert api.get("/api/nope").status_code == 404                       # unknown API paths stay 404s
    assert api.head("/api/health").status_code == 200                    # uptime pingers use HEAD
