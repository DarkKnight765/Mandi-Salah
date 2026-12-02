"""HTTP with retry and backoff, shared by the collectors."""
import re
import time

import httpx

RETRY_STATUS = {429, 500, 502, 503, 504}
_SECRET = re.compile(r"(api[-_]key=|Bearer\s+)[^&\s'\"]+", re.I)


def redact(text: str) -> str:
    """httpx errors include the full URL, query string and all; strip keys before logging or printing."""
    return _SECRET.sub(r"\1***", text)
# Some government endpoints refuse httpx's default User-Agent; identify ourselves honestly instead.
USER_AGENT = "MandiSalah-collector/0.1 (hackathon prototype)"


def make_client(timeout: float = 60) -> httpx.Client:
    return httpx.Client(timeout=timeout, headers={"User-Agent": USER_AGENT})


def request_with_retry(client: httpx.Client, method: str, url: str, *, max_retries: int = 5,
                       backoff: float = 2.0, sleep=time.sleep, **kwargs) -> httpx.Response:
    """Retries rate limits, server errors and network errors with exponential backoff.
    Other 4xx responses are returned to the caller as-is (they won't get better by retrying)."""
    for attempt in range(max_retries + 1):
        try:
            resp = client.request(method, url, **kwargs)
        except (httpx.TimeoutException, httpx.TransportError):
            if attempt == max_retries:
                raise
        else:
            if resp.status_code not in RETRY_STATUS or attempt == max_retries:
                return resp
            retry_after = resp.headers.get("Retry-After", "")
            if retry_after.isdigit():  # the server says how long to wait; believe it (capped)
                sleep(min(int(retry_after), 120))
                continue
        sleep(backoff * (2 ** attempt))
    raise RuntimeError("unreachable")
