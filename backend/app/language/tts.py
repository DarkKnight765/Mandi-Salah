"""Text to speech for voice-note replies: Microsoft Edge's free online voices (no key), Hindi for all of Hindi, Awadhi
and Bhojpuri (no service has an Awadhi or Bhojpuri voice). Returns MP3 bytes, or None on any failure: the farmer still
has the text reply, so a voice problem must never stop an answer."""
import asyncio
import logging

import edge_tts

log = logging.getLogger(__name__)
VOICES = {"en": "en-IN-NeerjaNeural"}
HINDI = "hi-IN-SwaraNeural"
last_error: str | None = None                   # shown by /api/health: the kind of the last failure, never the text


def synthesize(text: str, lang: str = "hi") -> bytes | None:
    global last_error

    async def run() -> bytes:
        parts = [c["data"] async for c in edge_tts.Communicate(text, VOICES.get(lang, HINDI)).stream()
                 if c["type"] == "audio"]
        return b"".join(parts)
    try:
        audio = asyncio.run(asyncio.wait_for(run(), 30))
    except Exception as e:                       # network, blocked IP, no audio: log the kind only
        last_error = f"{type(e).__name__}: {str(e)[:120]}"
        log.warning("tts failed: %s", last_error)
        return None
    last_error = None if audio else "no audio"
    return audio or None
