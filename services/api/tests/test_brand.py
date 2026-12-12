"""CMS-16: logo, wordmark, app icon, splash art and nav icons uploaded and published in /admin."""

import io
import json
from urllib.parse import urlsplit

from PIL import Image

from tests.test_cms import (  # noqa: F401
    ADMIN,
    CLEAN,
    EDITOR,
    REVIEWER,
    as_,
    first_admin,
    staff_team,
    through_review,
)
from tests.test_cms13 import manifest, publish, setup
from tests.test_lessons_media import M1, M2, jpeg, storage  # noqa: F401

M3 = "01JB00000000000000000000M3"


def png(w, h, fmt="PNG"):
    out = io.BytesIO()
    Image.new("RGBA", (w, h), (168, 121, 232, 0)).save(out, fmt)
    return out.getvalue()


def upload(client, mid, data, ctype="image/png"):
    r = client.post(
        "/admin/content/assets",
        json={"id": mid, "content_type": ctype, "bytes": len(data), "label": "Brand"},
    )
    assert r.status_code == 201, r.text
    up = urlsplit(r.json()["upload"]["url"])
    client.put(f"{up.path}?{up.query}", content=data, headers={"Content-Type": ctype})
    assert client.post(f"/admin/content/assets/{mid}/complete", json={"scan": CLEAN}).status_code == 200


def test_brand_pictures_are_checked_reviewed_and_published(client, outbox, storage):  # noqa: F811
    setup(client, outbox)
    as_(client, outbox, EDITOR)
    got = client.get("/admin/brand").json()
    assert [s["id"] for s in got["slots"]][:4] == ["logo", "wordmark", "icon", "splash"]
    assert {"id": "learner.games", "shape": "square", "min": 96} in got["slots"]
    assert got["brand"] == {} and got["live"] == {}

    upload(client, M1, png(1024, 1024))
    upload(client, M2, jpeg(), "image/jpeg")
    upload(client, M3, png(1263, 600, "WEBP"), "image/webp")
    # PNG/WebP only, big enough, square icons; unknown slots refused.
    bad = [
        ({"slot": "icon", "asset": M2}, "PNG or WebP"),
        ({"slot": "icon", "asset": M3}, "square"),
        ({"slot": "nope", "asset": M1}, "Unknown"),
    ]
    for body, msg in bad:
        r = client.post("/admin/brand/set", json=body)
        assert r.status_code == 422 and msg in r.json()["detail"]["message"], r.text
    r = client.post("/admin/brand/set", json={"slot": "icon", "asset": M1})
    assert r.status_code == 200 and r.json()["brand"] == {"icon": {"asset": M1}}
    client.post("/admin/brand/set", json={"slot": "logo", "asset": M3})
    client.post("/admin/brand/set", json={"slot": "learner.games", "asset": M1})
    assert client.get("/admin/brand").json()["assets"][M1]["approval"] == "waiting"

    # The reviewer sees what changed; publishing waits for the pictures to be approved.
    through_review(client, outbox, note="Brand")
    changes = client.get("/admin/content/review").json()
    assert "new picture for icon" in json.dumps(changes)
    r = client.post("/admin/content/publish", json={"note": "Brand"})
    assert r.status_code == 409 and "brand icon" in json.dumps(r.json())
    as_(client, outbox, REVIEWER)
    for m in (M1, M3):
        assert client.post(f"/admin/content/assets/{m}/decision", json={"approve": True}).status_code == 200
    as_(client, outbox, ADMIN)
    publish(client, "Brand")
    man = manifest(storage)
    pack = json.loads(storage.get_key(f"packs/{man['brand']['file']}"))
    assert pack["schema"] == "brand/1"
    assert pack["brand"] == {"icon": {"asset": M1}, "logo": {"asset": M3}, "learner.games": {"asset": M1}}

    # The app icon in every size comes from that one upload; the maskable one sits on cream.
    r = client.get("/content/brand/icon/192", follow_redirects=False)
    assert r.status_code == 307 and "/icons/" not in r.headers["location"]
    for size, px in (("192", 192), ("maskable-512", 512), ("32", 32)):
        assert client.get(f"/content/brand/icon/{size}", follow_redirects=False).status_code == 307
        made = Image.open(io.BytesIO(storage.get(f"{M1}-icon-{size}", 3_000_000)))
        assert made.size == (px, px) and made.format == "PNG"
    corner = Image.open(io.BytesIO(storage.get(f"{M1}-icon-maskable-512", 3_000_000))).getpixel((2, 2))
    assert corner[:3] == (255, 245, 227)
    assert client.get("/content/brand/icon/7", follow_redirects=False).status_code == 404

    # Back to the built-in icon: reset, review, publish.
    as_(client, outbox, EDITOR)
    assert client.post("/admin/brand/set", json={"slot": "icon"}).json()["brand"].get("icon") is None
    through_review(client, outbox, note="Built-in icon")
    as_(client, outbox, ADMIN)
    publish(client, "Built-in icon")
    r = client.get("/content/brand/icon/192", follow_redirects=False)
    assert r.headers["location"] == "/icons/icon-192.png"


def test_only_staff_editors_change_the_brand(client, outbox):
    staff_team(client, outbox)
    as_(client, outbox, REVIEWER)
    assert client.get("/admin/brand").status_code == 200
    assert client.post("/admin/brand/set", json={"slot": "icon"}).status_code == 403
