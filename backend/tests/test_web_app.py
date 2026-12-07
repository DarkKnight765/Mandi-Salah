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


def test_the_service_keeps_itself_awake_through_its_public_address():
    """Render counts only traffic through its front door, so the ping goes to the public URL, HEAD /api/health."""
    import asyncio

    import httpx

    from app import main
    seen = []

    def handler(request):
        seen.append((request.method, str(request.url)))
        if len(seen) == 2:
            raise httpx.ConnectError("down")            # a failed ping is logged, and the loop goes on
        return httpx.Response(200)

    real = httpx.AsyncClient

    async def run():
        main.httpx.AsyncClient = lambda **kw: real(transport=httpx.MockTransport(handler), **kw)
        try:
            task = asyncio.create_task(main.keep_awake("https://svc.example/", every=0.01))
            while len(seen) < 3:
                await asyncio.sleep(0.01)
            task.cancel()
        finally:
            main.httpx.AsyncClient = real

    asyncio.run(run())
    assert seen[0] == ("HEAD", "https://svc.example/api/health") and len(seen) >= 3
