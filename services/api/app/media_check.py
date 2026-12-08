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
        img = Image.open(io.BytesIO(data))
        fmt = img.format
        exif = img.getexif()
        size = img.size
        img.verify()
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
        raise Rejected("too_long", f"The recording is longer than {int(max_seconds)} seconds.")
    if seconds < 0.1:
        raise Rejected("too_short", "The recording is empty.")
    out = b"RIFF" + (4 + 24 + 8 + len(sound)).to_bytes(4, "little") + b"WAVE"
    out += b"fmt " + (16).to_bytes(4, "little") + fmt
    out += b"data" + len(sound).to_bytes(4, "little") + sound
    return out, round(seconds, 2)
