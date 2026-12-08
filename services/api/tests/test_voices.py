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
    # CMS-12: devices find it through the manifest: one small file for Jumbo only.
    m = client.get("/content/manifest?channel=production").json()
    assert set(m["voices"]) == {"jumbo"} and m["voices"]["jumbo"]["count"] == 1
    pack = client.get(f"/content/packs/{m['voices']['jumbo']['file']}").json()
    assert pack["recordings"] == {LINE: {"asset": mid, "hash": "abc12", "seconds": 1.5}}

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


def loud_wav(amp, seconds=1.0, rate=22050):
    import math

    sound = b"".join(
        struct.pack("<h", int(amp * 32767 * math.sin(2 * math.pi * 440 * i / rate)))
        for i in range(int(rate * seconds))
    )
    fmt = struct.pack("<HHIIHH", 1, 1, rate, rate * 2, 2, 16)
    body = b"WAVE" + b"fmt " + struct.pack("<I", 16) + fmt + b"data" + struct.pack("<I", len(sound)) + sound
    return b"RIFF" + struct.pack("<I", len(body)) + body


def finish_sound(client, mid, data):
    r = client.post("/admin/voices/uploads", json={"id": mid, "bytes": len(data), "label": "ding"})
    up = urlsplit(r.json()["upload"]["url"])
    client.put(f"{up.path}?{up.query}", content=data, headers={"Content-Type": "audio/wav"})
    return client.post(f"/admin/voices/uploads/{mid}/complete", json={"kind": "sound"})


def test_sound_effects_replace_and_reset(client, outbox, storage, first_admin):  # noqa: F811
    imported(client, outbox)
    as_(client, outbox, ADMIN)
    assert client.get("/admin/sounds").json()["sounds"] == {}
    # Too long, then too loud: refused with the reason.
    r = finish_sound(client, "01JC0000000000000000SNDXX1", loud_wav(0.2, 3.5))
    assert r.status_code == 422 and r.json()["detail"]["code"] == "too_long"
    r = finish_sound(client, "01JC0000000000000000SNDXX2", loud_wav(0.95, 1))
    assert r.status_code == 422 and r.json()["detail"]["code"] == "too_loud"
    r = finish_sound(client, "01JC0000000000000000SNDXX3", loud_wav(0.2, 0.6))
    assert r.status_code == 200, r.text
    # A voice recording can't be a sound effect.
    mid = "01JC0000000000000000VXXXE5"
    upload(client, mid, wav(1))
    assert client.post("/admin/sounds/set", json={"slot": "miss", "asset": mid}).status_code == 422

    r = client.post("/admin/sounds/set", json={"slot": "miss", "asset": "01JC0000000000000000SNDXX3"})
    assert r.status_code == 200, r.text
    assert r.json()["sounds"]["miss"]["asset"] == "01JC0000000000000000SNDXX3"
    changes = client.get("/admin/content").json()["draft"]["changes"]
    assert any(c["kind"] == "sounds" and "new sound for miss" in c["changes"] for c in changes)
    # Published, it reaches devices through the manifest (CMS-12).
    staff_team(client, outbox)
    through_review(client, outbox, note="A kinder wrong sound")
    assert client.post("/admin/content/publish", json={"note": "A kinder wrong sound"}).status_code == 200
    m = client.get("/content/manifest?channel=production").json()
    pack = client.get(f"/content/packs/{m['sounds']['file']}").json()
    assert pack["sounds"]["miss"]["asset"] == "01JC0000000000000000SNDXX3"
    # Reset to built-in.
    as_(client, outbox, ADMIN)
    r = client.post("/admin/sounds/set", json={"slot": "miss"})
    assert "miss" not in r.json()["sounds"]
    assert client.post("/admin/sounds/set", json={"slot": "boom"}).status_code == 422
