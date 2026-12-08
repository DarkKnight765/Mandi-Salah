"""Text to speech for voice-note replies: Microsoft Edge's free online voices (no key), Hindi for all of Hindi, Awadhi
and Bhojpuri (no service has an Awadhi or Bhojpuri voice). Returns MP3 bytes, or None on any failure: the farmer still
has the text reply, so a voice problem must never stop an answer."""
import asyncio
import logging

import edge_tts

log = logging.getLogger(__name__)
VOICES = {"en": "en-IN-NeerjaNeural"}
HINDI = "hi-IN-SwaraNeural"


def synthesize(text: str, lang: str = "hi") -> bytes | None:
    async def run() -> bytes:
        parts = [c["data"] async for c in edge_tts.Communicate(text, VOICES.get(lang, HINDI)).stream()
                 if c["type"] == "audio"]
        return b"".join(parts)
    try:
        return asyncio.run(asyncio.wait_for(run(), 20)) or None
    except Exception as e:                       # network, blocked IP, no audio: log the kind only
        log.warning("tts failed: %s", type(e).__name__)
        return None
