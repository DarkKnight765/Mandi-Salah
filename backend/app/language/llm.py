"""Claude API access for the two language jobs: parsing questions and rephrasing templates.

Every call returns None on any failure (no key, network, rate limit, refusal); callers then use the rule-based path,
so the demo never depends on the API being reachable.
"""
import json
import logging

import anthropic

from ..config import settings

log = logging.getLogger(__name__)
_client: anthropic.Anthropic | None = None

# Models with a server-side refusal fallback. Haiku has none, so plain requests are sent there.
_FALLBACK_MODELS = ("claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-2")


def client() -> anthropic.Anthropic | None:
    global _client
    if _client is None and settings.anthropic_api_key:
        _client = anthropic.Anthropic(api_key=settings.anthropic_api_key, timeout=30, max_retries=2)
    return _client


def _create(c: anthropic.Anthropic, **kw):
    if settings.claude_model in _FALLBACK_MODELS:
        try:
            return c.beta.messages.create(betas=["server-side-fallback-2026-07-01"], fallbacks="default", **kw)
        except anthropic.BadRequestError as e:  # e.g. fallbacks not accepted for this account: retry plain
            log.warning("fallback request rejected (%s); retrying without fallbacks", e.message)
    return c.messages.create(**kw)


def _call(system: str, user: str, output_format: dict | None = None, max_tokens: int = 4000) -> str | None:
    c = client()
    if c is None:
        return None
    output_config = {"effort": "low"}
    if output_format:
        output_config["format"] = output_format
    try:
        resp = _create(c, model=settings.claude_model, max_tokens=max_tokens, system=system,
                       messages=[{"role": "user", "content": user}], output_config=output_config)
    except anthropic.RateLimitError:
        log.warning("Claude rate limited; using rule-based fallback")
        return None
    except anthropic.APIStatusError as e:
        log.warning("Claude API error %s; using rule-based fallback", e.status_code)
        return None
    except anthropic.APIConnectionError:
        log.warning("Claude unreachable; using rule-based fallback")
        return None
    if resp.stop_reason in ("refusal", "max_tokens"):
        log.warning("Claude stopped with %s; using rule-based fallback", resp.stop_reason)
        return None
    return next((b.text for b in resp.content if b.type == "text"), None)


def structured(system: str, user: str, schema: dict) -> dict | None:
    text = _call(system, user, {"type": "json_schema", "schema": schema})
    if not text:
        return None
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        log.warning("Claude returned invalid JSON; using rule-based fallback")
        return None


def text(system: str, user: str) -> str | None:
    return _call(system, user)
