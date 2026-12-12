"""Server-side checks on uploaded media (SAF-02). The device already strips metadata and
resizes photos; the server checks again and refuses anything that doesn't look right,
above all a photo that still carries GPS location data."""

import io

from PIL import Image, UnidentifiedImageError

GPS_IFD = 0x8825
IMAGE_FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}
MAX_SIDE = 2048


class Rejected(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def check_photo(data: bytes) -> str:
    """Returns the real content type, or raises Rejected."""
    try:
        # verify() must come straight after open (PNG refuses otherwise), then reopen to read.
        Image.open(io.BytesIO(data)).verify()
        img = Image.open(io.BytesIO(data))
        fmt = img.format
        exif = img.getexif()
        size = img.size
    except (UnidentifiedImageError, OSError, SyntaxError) as e:
        raise Rejected("bad_file", "That isn't a photo we can use.") from e
    if fmt not in IMAGE_FORMATS:
        raise Rejected("bad_file", "Photos must be JPEG, PNG or WebP.")
    if exif and exif.get_ifd(GPS_IFD):
        raise Rejected("gps_metadata", "The photo still has location data, so it wasn't saved.")
    if max(size) > MAX_SIDE:
        raise Rejected("too_big", "The photo is too large.")
    return IMAGE_FORMATS[fmt]


def check_voice(data: bytes) -> str:
    """Recognise the clip's container from its first bytes."""
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "audio/wav"
    if data[:4] == b"\x1a\x45\xdf\xa3":
        return "audio/webm"
    if data[:4] == b"OggS":
        return "audio/ogg"
    if data[4:8] == b"ftyp":
        return "audio/mp4"
    raise Rejected("bad_file", "That isn't a voice clip we can play.")


VOICE_MAX = 2_000_000
VOICE_SECONDS = 30.0


def clean_wav(data: bytes, max_seconds: float = VOICE_SECONDS) -> tuple[bytes, float]:
    """CMS-10: a staff recording arrives as plain PCM WAV (the browser re-encodes it). Check it
    and rebuild it from only its format and sound, so no metadata (names, devices, dates) is
    kept. Returns the clean file and its length in seconds, or raises Rejected."""
    if len(data) > VOICE_MAX:
        raise Rejected("too_big", "The recording is over 2 MB.")
    if data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise Rejected("bad_file", "That isn't a recording we can use.")
    fmt = sound = None
    at = 12
    while at + 8 <= len(data):
        cid, size = data[at : at + 4], int.from_bytes(data[at + 4 : at + 8], "little")
        body = data[at + 8 : at + 8 + size]
        if cid == b"fmt ":
            fmt = body[:16]
        elif cid == b"data":
            sound = body
        at += 8 + size + (size & 1)
    if not fmt or sound is None or len(fmt) < 16:
        raise Rejected("bad_file", "That isn't a recording we can use.")
    audio_format = int.from_bytes(fmt[0:2], "little")
    channels = int.from_bytes(fmt[2:4], "little")
    rate = int.from_bytes(fmt[4:8], "little")
    byte_rate = int.from_bytes(fmt[8:12], "little")
    bits = int.from_bytes(fmt[14:16], "little")
    if (
        audio_format != 1
        or channels not in (1, 2)
        or bits != 16
        or not 8000 <= rate <= 48000
        or not byte_rate
    ):
        raise Rejected("bad_file", "That isn't a recording we can use.")
    seconds = len(sound) / byte_rate
    if seconds > max_seconds:
        raise Rejected("too_long", f"It's longer than {int(max_seconds)} seconds.")
    if seconds < 0.1:
        raise Rejected("too_short", "The recording is empty.")
    out = b"RIFF" + (4 + 24 + 8 + len(sound)).to_bytes(4, "little") + b"WAVE"
    out += b"fmt " + (16).to_bytes(4, "little") + fmt
    out += b"data" + len(sound).to_bytes(4, "little") + sound
    return out, round(seconds, 2)


SOUND_SECONDS = 3.0
SOUND_MAX_LOUD_DB = -9.0


def loudest_db(wav: bytes) -> float:
    """CMS-11: the loudest 50 ms of a clean 16-bit WAV (RMS), in dB below full scale. Mirrors
    `loudness` in packages/domain/src/voices.js."""
    import array
    import math

    channels = int.from_bytes(wav[22:24], "little")
    rate = int.from_bytes(wav[24:28], "little")
    samples = array.array("h")
    samples.frombytes(wav[44 : 44 + (len(wav) - 44) // 2 * 2])
    if channels == 2:
        samples = array.array("h", samples[::2])
    win = max(1, round(rate * 0.05))
    total = loud = 0.0
    for i, v in enumerate(samples):
        x = v / 32768
        total += x * x
        if i >= win:
            y = samples[i - win] / 32768
            total -= y * y
        if i >= win - 1:
            loud = max(loud, math.sqrt(max(0.0, total) / win))
    if len(samples) < win:
        loud = math.sqrt(total / max(1, len(samples)))
    return round(20 * math.log10(loud), 1) if loud > 0 else -120.0


def check_sound(data: bytes) -> tuple[bytes, float]:
    """CMS-11: a sound effect is a clean WAV of at most 3 seconds, never loud enough to startle."""
    clean, seconds = clean_wav(data, SOUND_SECONDS)
    if loudest_db(clean) > SOUND_MAX_LOUD_DB:
        raise Rejected("too_loud", "The sound is too loud. Make it quieter so it never startles a child.")
    return clean, seconds
