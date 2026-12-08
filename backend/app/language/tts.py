"""Text to speech for voice-note replies: Microsoft Edge's free online voices (no key), Hindi for all of Hindi, Awadhi
and Bhojpuri (no service has an Awadhi or Bhojpuri voice). Returns MP3 bytes, or None on any failure: the farmer still
has the text reply, so a voice problem must never stop an answer."""
import asyncio
import logging
import shutil
import subprocess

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


def as_ogg(mp3: bytes) -> bytes | None:
    """MP3 -> OGG/Opus mono, the format WhatsApp shows as a voice-note bubble (and Telegram with a waveform).
    None without ffmpeg (a laptop): the MP3 is sent as it is."""
    if not shutil.which("ffmpeg"):
        return None
    try:
        out = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-ar", "48000", "-c:a", "libopus",
                              "-b:a", "32k", "-application", "voip", "-f", "ogg", "pipe:1"],
                             input=mp3, capture_output=True, timeout=30, check=True).stdout
    except (subprocess.SubprocessError, OSError) as e:
        log.warning("ogg conversion failed: %s", type(e).__name__)
        return None
    return out or None
