"""CMS-10: staff upload a recording for each line and buddy; draft, review, publish."""

import struct
from urllib.parse import urlsplit

from app.media_check import Rejected, clean_wav
from tests.test_cms import (  # noqa: F401
    ADMIN,
    EDITOR,
    as_,
    first_admin,
    imported,
    staff_team,
    storage,
    through_review,
)

LINE = "buddy/lesson.correct/0"


def wav(seconds=1.0, rate=22050, extra=b""):
    sound = b"\x00\x01" * int(rate * seconds)
    fmt = struct.pack("<HHIIHH", 1, 1, rate, rate * 2, 2, 16)
    body = (
        b"WAVE"
        + b"fmt "
        + struct.pack("<I", 16)
        + fmt
        + extra
        + b"data"
        + struct.pack("<I", len(sound))
        + sound
    )
    return b"RIFF" + struct.pack("<I", len(body)) + body


def upload(client, mid, data):
    r = client.post("/admin/voices/uploads", json={"id": mid, "bytes": len(data), "label": "Yes!"})
    assert r.status_code == 201, r.text
    up = urlsplit(r.json()["upload"]["url"])
    assert (
        client.put(f"{up.path}?{up.query}", content=data, headers={"Content-Type": "audio/wav"}).status_code
        == 204
    )
    return client.post(f"/admin/voices/uploads/{mid}/complete")


def test_clean_wav_keeps_only_the_sound_and_checks_length():
    tagged = wav(1.0, extra=b"LIST" + struct.pack("<I", 12) + b"INFOIART" + b"\x00" * 4)
    clean, seconds = clean_wav(tagged)
    assert seconds == 1.0
    assert b"LIST" not in clean and b"INFO" not in clean
    for bad, code in ((wav(31), "too_long"), (b"ID3" + b"\x00" * 100, "bad_file")):
        try:
            clean_wav(bad)
            raise AssertionError("should be refused")
        except Rejected as r:
            assert r.code == code


def test_upload_a_recording_for_a_buddy_and_publish_it(client, outbox, storage, first_admin):  # noqa: F811
    imported(client, outbox)
    staff_team(client, outbox)
    as_(client, outbox, EDITOR)
    mid = "01JC0000000000000000VXXXE1"
    r = upload(client, mid, wav(1.5))
    assert r.status_code == 200, r.text
    assert r.json()["seconds"] == 1.5
    r = client.post("/admin/voices/set", json={"line": LINE, "buddy": "jumbo", "asset": mid, "hash": "abc12"})
    assert r.status_code == 200, r.text
    assert r.json()["recordings"][LINE]["jumbo"] == {"asset": mid, "hash": "abc12", "seconds": 1.5}
    assert r.json()["live"] == {}  # children don't hear it until it's published

    # The draft shows the change for review, then it's published.
    changes = client.get("/admin/content").json()["draft"]["changes"]
    assert any(
        c["kind"] == "voices" and "recorded buddy/lesson.correct/0 for Jumbo" in c["changes"] for c in changes
    )
    through_review(client, outbox, note="Jumbo's voice")
    assert client.post("/admin/content/publish", json={"note": "Jumbo's voice"}).status_code == 200
    assert client.get("/admin/voices").json()["live"][LINE]["jumbo"]["asset"] == mid
    # Anyone can now load the published recording.
    assert client.get(f"/content/assets/{mid}", follow_redirects=False).status_code == 307

    # Remove it again (a new draft).
    as_(client, outbox, EDITOR)
    r = client.post("/admin/voices/set", json={"line": LINE, "buddy": "jumbo"})
    assert LINE not in r.json()["recordings"]


def test_bad_recordings_and_bad_lines_are_refused(client, outbox, storage, first_admin):  # noqa: F811
    imported(client, outbox)
    as_(client, outbox, ADMIN)
    r = upload(client, "01JC0000000000000000VXXXE2", wav(31))
    assert r.status_code == 422 and r.json()["detail"]["code"] == "too_long"
    assert client.post("/admin/voices/uploads", json={"bytes": 3_000_000}).status_code == 422
    bad = [
        {"line": "nope/x", "buddy": "zip", "asset": "01JC0000000000000000VXXXE2", "hash": "a"},
        {"line": LINE, "buddy": "bob", "asset": "01JC0000000000000000VXXXE2", "hash": "a"},
    ]
    for body in bad:
        assert client.post("/admin/voices/set", json=body).status_code == 422
    # A recording that never finished can't go on a line.
    r = client.post(
        "/admin/voices/set",
        json={"line": LINE, "buddy": "zip", "asset": "01JC0000000000000000VXXXE2", "hash": "a"},
    )
    assert r.status_code == 422
