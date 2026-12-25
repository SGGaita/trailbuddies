"""The content admin (CMS-01…04). Mirrors packages/domain/src/cms.js and the checks in
packages/content-schema.

- Staff roles: admin, editor, reviewer, moderator. The emails in TB_ADMIN_EMAILS are admins.
- Built-in content (the subject catalogue, each unit and its asset manifest) is versioned.
  Version 1 is the import of the files in the code. A draft holds only the documents that
  changed. Publishing makes the next version and builds the same content packs devices already
  download (CNT-02), so devices need no change and play the new content offline.
"""

import hashlib
import json
import re
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path

from jsonschema import Draft202012Validator
from referencing import Registry
from referencing.jsonschema import DRAFT202012
from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from .db import utcnow
from .ids import ulid
from .models import AdminLog, ContentAsset, ContentDoc, ContentVersion, StaffMember, User
from .packs import manifest_key
from .settings import get_settings

ROLE_CAN = {
    "admin": {"edit", "review", "publish", "approve-asset", "roles", "moderate", "plans"},
    "editor": {"edit"},
    "reviewer": {"review", "approve-asset"},
    "moderator": {"moderate"},
}
OPEN = ("draft", "submitted", "approved")  # a version not yet published (CMS-06)
BADGES = ("badges", "built-in")  # the built-in badges document (CMS-08)
VOICES = ("voices", "all")  # recordings by line and buddy (CMS-10)
SOUNDS = ("sounds", "all")  # sound effects by slot (CMS-11)
BRAND = ("brand", "all")  # logo, wordmark, app icon, splash art and nav icons by slot (CMS-16)
HELD = ("held", "draft")  # the draft's changes held back from the next release (CMS-17)
PARKED = "parked"  # a version holding held-back changes while the rest is published
NAV_ICONS = {
    "learner": ("map", "games", "shop", "room", "badges", "wishes"),
    "family": ("home", "progress", "create", "rewards", "settings"),
    "teach": ("home", "class", "assign", "progress", "badges", "classroom"),
}
# RWD-06: treasure room things staff can replace with a picture (same as economy.json's room list).
ROOM_ART = (
    "rug",
    "plant",
    "lamp",
    "painting",
    "beanbag",
    "clock",
    "toybox",
    "bookshelf",
    "bed",
    "fish",
    "bunny",
    "kitten",
    "puppy",
    "wall-stripes",
    "wall-stars",
    "wall-leaves",
    "floor-grass",
    "floor-carpet",
    "floor-tiles",
)
# RWD-07: stickers staff can replace with a picture (same as economy.json's albums).
STICKER_ART = (
    "ocean-fish",
    "ocean-octopus",
    "ocean-whale",
    "ocean-crab",
    "ocean-starfish",
    "ocean-turtle",
    "ocean-jellyfish",
    "ocean-shell",
    "ocean-dolphin",
    "ocean-seahorse",
    "ocean-shark",
    "ocean-boat",
    "safari-lion",
    "safari-elephant",
    "safari-giraffe",
    "safari-zebra",
    "safari-hippo",
    "safari-monkey",
    "safari-rhino",
    "safari-cheetah",
    "safari-parrot",
    "safari-tree",
    "safari-tent",
    "safari-sun",
    "space-rocket",
    "space-moon",
    "space-planet",
    "space-star",
    "space-comet",
    "space-astronaut",
    "space-alien",
    "space-ufo",
    "space-satellite",
    "space-telescope",
    "space-earth",
    "space-meteor",
)
# RWD-10: memory card backs and trail decorations (same as economy.json's looks).
LOOK_ART = (
    "cards-ocean",
    "cards-jungle",
    "cards-space",
    "cards-candy",
    "trail-flowers",
    "trail-flags",
    "trail-balloons",
    "trail-lanterns",
)
# Same as packages/domain/src/brand.js: (slot, shape, smallest side).
BRAND_SLOTS = (
    ("logo", "whole", 300),
    ("wordmark", "whole", 120),
    ("icon", "square", 512),
    ("splash", "whole", 600),
    *((f"{area}.{item}", "square", 96) for area, items in NAV_ICONS.items() for item in items),
    *((f"room.{item}", "square", 128) for item in ROOM_ART),
    *((f"sticker.{item}", "square", 96) for item in STICKER_ART),
    *((f"look.{item}", "square", 128) for item in LOOK_ART),
)
BRAND_SLOT_IDS = tuple(s[0] for s in BRAND_SLOTS)
SOUND_SLOTS = (
    "right",
    "miss",
    "done",
    "trophy",
    "badge",
    "unlock",
    "treasure",
    "tap",
    "game-start",
    "game-win",
    "game-flip",
    "game-match",
)
ROLES = tuple(ROLE_CAN)
UPLOAD_PREFIX = "uploads/"


def role_of(db: DbSession, user: User) -> str | None:
    email = user.email.lower()
    if email in get_settings().admins:
        return "admin"
    m = db.get(StaffMember, email)
    return m.role if m else None


def can(role: str | None, action: str) -> bool:
    return bool(role) and action in ROLE_CAN.get(role, set())


def log(db: DbSession, who: str, action: str, target: str, detail: dict | None = None) -> None:
    db.add(AdminLog(id=ulid(), who=who, action=action, target=target, detail=detail))


# --- Validation: the same JSON Schemas as packages/content-schema ------------------------

FILES = {
    "unit": "unit.json",
    "catalogue": "subject-catalogue.json",
    "assets": "asset-manifest.json",
    "badge": "badge.json",
}


@lru_cache
def _validators() -> dict:
    schemas = json.loads((Path(__file__).parent / "content_schemas.json").read_text())
    # Draft 2020-12 everywhere (the files don't all say which draft they are).
    registry = Registry().with_resources((s["$id"], DRAFT202012.create_resource(s)) for s in schemas.values())
    return {k: Draft202012Validator(schemas[f], registry=registry) for k, f in FILES.items()}


def _path(err) -> str:
    return "".join(f"/{p}" for p in err.absolute_path) or "(root)"


def _dupes(xs: list) -> list:
    seen, out = set(), []
    for x in xs:
        if x in seen and x not in out:
            out.append(x)
        seen.add(x)
    return out


def unit_checks(unit: dict) -> list[str]:
    """packages/content-schema unitChecks: rules JSON Schema can't express."""
    errors = []
    ids = [i["id"] for i in unit["items"]]
    errors += [f'item id "{d}" is used twice' for d in _dupes(ids)]
    errors += [f'lesson id "{d}" is used twice' for d in _dupes([lesson["id"] for lesson in unit["lessons"]])]
    known, introduced = set(ids), set()
    for i, lesson in enumerate(unit["lessons"]):
        if not lesson["focus"] and not lesson.get("review"):
            errors.append(f'lesson "{lesson["id"]}": needs new (focus) or review items')
        if not lesson["id"].startswith(unit["id"] + "-"):
            errors.append(f'lesson {i + 1}: id should start with "{unit["id"]}-"')
        for f in lesson["focus"]:
            if f not in known:
                errors.append(f'lesson "{lesson["id"]}": focus item "{f}" is not in items')
            introduced.add(f)
        for r in lesson.get("review", []):
            if r not in known:
                errors.append(f'lesson "{lesson["id"]}": review item "{r}" is not in items')
            elif r not in introduced:
                errors.append(f'lesson "{lesson["id"]}": review item "{r}" hasn\'t been introduced yet')
        for e in lesson["exercises"]:
            if e.get("choices") and e["choices"] > len(ids):
                errors.append(f'lesson "{lesson["id"]}": {e["choices"]} choices but only {len(ids)} items')
    unused = [i for i in ids if i not in introduced]
    if unused:
        errors.append(f"items never introduced in a lesson: {', '.join(unused)}")
    # CNT-12: word building points at words in this unit and spells out.
    by_id_all = {i["id"]: i for i in unit["items"]}
    for it in unit["items"]:
        b = it.get("build")
        if not b:
            continue
        word = it["label"].lower()
        if b.get("join"):
            p, q = (by_id_all.get(x) for x in b["join"])
            if not p or not q:
                errors.append(f'item "{it["id"]}": join points at a word that isn\'t in this unit')
            elif p["label"].lower() + q["label"].lower() != word:
                errors.append(f'item "{it["id"]}": {p["label"]} + {q["label"]} doesn\'t make {it["label"]}')
        elif b.get("from"):
            f = by_id_all.get(b["from"])
            if not f or f["id"] == it["id"]:
                errors.append(
                    f'item "{it["id"]}": builds from "{b["from"]}", which is not another item in this unit'
                )
            elif b.get("add") and f["label"].lower() + b["add"] != word:
                errors.append(f'item "{it["id"]}": {f["label"]} + {b["add"]} doesn\'t make {it["label"]}')
            elif not b.get("add") and len(f["label"]) != len(it["label"]):
                errors.append(
                    f'item "{it["id"]}": {f["label"]} and {it["label"]} need the same number of letters'
                )
        else:
            errors.append(f'item "{it["id"]}": build needs from or join')
    # CNT-10: an opposite points at another item in the unit, and back.
    by_id = {i["id"]: i for i in unit["items"]}
    for it in unit["items"]:
        o = by_id.get(it.get("opposite")) if it.get("opposite") else None
        if it.get("opposite") and (not o or o["id"] == it["id"]):
            errors.append(
                f'item "{it["id"]}": its opposite "{it["opposite"]}" is not another item in this unit'
            )
        elif o and o.get("opposite") and o["opposite"] != it["id"]:
            errors.append(f'item "{it["id"]}": its opposite "{o["id"]}" points at "{o["opposite"]}" instead')
    # LES-21: scene hunts point at items that exist; a scene-hunt step needs a scene.
    scenes = unit.get("scenes") or []
    errors += [f'scene id "{d}" is used twice' for d in _dupes([s["id"] for s in scenes])]
    for scene in scenes:
        hot = scene["hotspots"]
        errors += [
            f'scene "{scene["id"]}": hotspot id "{d}" is used twice' for d in _dupes([h["id"] for h in hot])
        ]
        for h in hot:
            if h.get("item") and h["item"] not in known:
                where = f'scene "{scene["id"]}": hotspot "{h["id"]}"'
                errors.append(f'{where} points at "{h["item"]}", which is not in items')
    if not scenes and any(
        e["type"] == "scene-hunt" for lesson in unit["lessons"] for e in lesson["exercises"]
    ):
        errors.append('scene-hunt steps need a scene (add "scenes")')
    return errors


def problems(kind: str, data) -> list[str]:
    if kind == "badges":
        out = [f"badge {b.get('id', i)}: {e}" for i, b in enumerate(data) for e in problems("badge", b)]
        return out or [f'badge id "{d}" is used twice' for d in _dupes([b["id"] for b in data])]
    v = _validators()[kind]
    errors = [f"{_path(e)} {e.message}" for e in sorted(v.iter_errors(data), key=lambda e: list(e.path))]
    if not errors and kind == "unit":
        errors = unit_checks(data)
    if not errors and kind == "catalogue":
        units = [u["id"] for s in data["subjects"] for u in s["units"]]
        errors = [f'subject id "{d}" is used twice' for d in _dupes([s["id"] for s in data["subjects"]])]
        errors += [f'unit id "{d}" is used twice' for d in _dupes(units)]
    return errors


def slug(text: str) -> str:
    """packages/domain slug: lower-case words joined by hyphens, at most 40 characters."""
    import unicodedata

    t = unicodedata.normalize("NFKD", str(text or "").lower())
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return t[:40].rstrip("-") if len(t) > 40 else t


def new_id(name: str, taken) -> str:
    """packages/domain newId: unique among `taken`, with -2, -3… when needed."""
    base = slug(name) or "item"
    out, n = base, 2
    while out in taken:
        out, n = f"{base}-{n}", n + 1
    return out


def new_unit(p: dict, src: dict | None = None) -> dict:
    """packages/domain newUnit: blank (four starter words) or a copy, always a draft."""
    uid = p["id"]
    if src:
        copy = json.loads(json.dumps(src))
        lessons = [{**lesson, "id": f"{uid}-{i + 1}"} for i, lesson in enumerate(copy["lessons"])]
        return {
            **copy,
            "id": uid,
            "subject": p["subject"],
            "title": p["title"],
            "band": p["band"],
            "status": "draft",
            "lessons": lessons,
        }
    words = [
        ("word-one", "word one", "1️⃣"),
        ("word-two", "word two", "2️⃣"),
        ("word-three", "word three", "3️⃣"),
        ("word-four", "word four", "4️⃣"),
    ]
    return {
        "schema": "unit/1",
        "id": uid,
        "subject": p["subject"],
        "title": p["title"],
        "band": p["band"],
        "status": "draft",
        "summary": f"Words about {p['title'].lower()}.",
        "items": [{"id": w, "label": label, "emoji": e} for w, label, e in words],
        "lessons": [
            {
                "id": f"{uid}-1",
                "title": "Meet the words",
                "focus": [w for w, _, _ in words],
                "exercises": [
                    {"type": "listen-tap"},
                    {"type": "listen-tap"},
                    {"type": "match"},
                    {"type": "name-it"},
                ],
            }
        ],
        "checkpoint": {"review": 4, "game": "jigsaw"},
    }


def sync_entry(entry: dict, unit: dict) -> dict:
    out = {**entry, "title": unit["title"], "band": unit["band"], "status": unit["status"]}
    if entry.get("lessons") is not None:
        out["lessons"] = len(unit["lessons"])
    return out


# --- Versions --------------------------------------------------------------------------


def live_version(db: DbSession) -> ContentVersion | None:
    return db.scalar(
        select(ContentVersion).where(ContentVersion.status == "published").order_by(ContentVersion.id.desc())
    )


def draft_version(db: DbSession) -> ContentVersion | None:
    """The version being worked on: a draft, submitted for review, or approved (CMS-06)."""
    return db.scalar(select(ContentVersion).where(ContentVersion.status.in_(OPEN)))


def authors(db: DbSession, draft: ContentVersion) -> list[str]:
    """Everyone who changed something in the draft: none of them may approve it (CMS-06)."""
    return sorted(set(db.scalars(select(ContentDoc.updated_by).where(ContentDoc.version_id == draft.id))))


def reopen(db: DbSession, draft: ContentVersion, who: str) -> None:
    """An edit to a submitted or approved draft sends it back to draft: it's reviewed again."""
    if draft.status != "draft":
        log(db, who, "draft_reopened", f"v{draft.id}", {"was": draft.status})
        draft.status = "draft"
        draft.approved_by = draft.approved_at = None


def docs(db: DbSession, upto: int | None, with_draft: bool = False) -> dict[tuple[str, str], ContentDoc]:
    """The content as of a version: for each document, its newest copy in a published version
    up to `upto` (and in the draft, when asked)."""
    versions = db.scalars(select(ContentVersion)).all()
    allowed = {v.id for v in versions if v.status == "published" and (upto is None or v.id <= upto)}
    if with_draft:
        allowed |= {v.id for v in versions if v.status in OPEN}
    out: dict[tuple[str, str], ContentDoc] = {}
    for d in db.scalars(
        select(ContentDoc).where(ContentDoc.version_id.in_(allowed)).order_by(ContentDoc.version_id)
    ):
        out[(d.kind, d.key)] = d
    return out


def put_doc(db: DbSession, version: ContentVersion, kind: str, key: str, data: dict, who: str) -> None:
    d = db.scalar(
        select(ContentDoc).where(
            ContentDoc.version_id == version.id, ContentDoc.kind == kind, ContentDoc.key == key
        )
    )
    if d:
        d.data, d.updated_by, d.updated_at = data, who, utcnow()
    else:
        db.add(ContentDoc(id=ulid(), version_id=version.id, kind=kind, key=key, data=data, updated_by=who))


def ensure_draft(db: DbSession, who: str) -> ContentVersion:
    d = draft_version(db)
    if not d:
        top = db.scalar(select(ContentVersion.id).order_by(ContentVersion.id.desc()).limit(1))
        d = ContentVersion(id=(top or 0) + 1, status="draft", created_by=who)
        db.add(d)
        db.flush()
    else:
        reopen(db, d, who)
    return d


# --- What changed (the draft banner; the reviewer's list in S13) ------------------------


def _item_text(i: dict) -> str:
    return "|".join(str(i.get(k) or "") for k in ("label", "say", "fact", "emoji", "image"))


def diff_unit(before: dict | None, after: dict) -> list[str]:
    """packages/domain diffUnit."""
    if not before:
        return [f"new unit “{after['title']}”"]
    out = []
    if before["title"] != after["title"]:
        out.append(f"renamed to “{after['title']}”")
    if before["band"] != after["band"]:
        out.append(f"band {before['band']} → {after['band']}")
    if before["status"] != after["status"]:
        out.append(
            "marked ready for children"
            if after["status"] == "ready"
            else f"status {before['status']} → {after['status']}"
        )
    if (before.get("summary") or "") != (after.get("summary") or ""):
        out.append("summary changed")
    was = {i["id"]: i for i in before["items"]}
    now = {i["id"]: i for i in after["items"]}
    added = [i["label"] for i in after["items"] if i["id"] not in was]
    removed = [i["label"] for i in before["items"] if i["id"] not in now]
    changed = [
        i["label"] for i in after["items"] if i["id"] in was and _item_text(was[i["id"]]) != _item_text(i)
    ]
    if added:
        out.append("added " + ", ".join(added))
    if removed:
        out.append("removed " + ", ".join(removed))
    if changed:
        out.append("edited " + ", ".join(changed))

    def order(u):
        return [i["id"] for i in u["items"] if i["id"] in was and i["id"] in now]

    if not added and not removed and order(before) != order(after):
        out.append("items reordered")
    if before["lessons"] != after["lessons"]:
        out.append("lessons changed")
    return out


def diff_catalogue(before: dict | None, after: dict) -> list[str]:
    """The map's changes in plain words: trails added, renamed, archived or moved; unit order."""
    if not before:
        return []
    out = []
    was = {x["id"]: x for x in before["subjects"]}
    now = {x["id"]: x for x in after["subjects"]}
    for x in after["subjects"]:
        b = was.get(x["id"])
        if not b:
            out.append(f"new trail “{x['name']}”")
            continue
        if bool(b.get("archived")) != bool(x.get("archived")):
            out.append(f"{'archived' if x.get('archived') else 'restored'} “{x['name']}”")
        if (b["name"], b["place"]) != (x["name"], x["place"]):
            out.append(f"renamed “{b['name']}” to “{x['name']}” ({x['place']})")
        if b.get("art") != x.get("art"):
            out.append(f"new island art for “{x['name']}”")
        kept = [e["id"] for e in b["units"] if any(e["id"] == f["id"] for f in x["units"])]
        if [e["id"] for e in x["units"] if e["id"] in kept] != kept:
            out.append(f"units reordered in “{x['name']}”")
        added = [e["title"] for e in x["units"] if e["id"] not in {f["id"] for f in b["units"]}]
        if added:
            out.append(f"added {', '.join(added)} to “{x['name']}”")
    common = [i for i in was if i in now]
    if [i for i in now if i in common] != common:
        out.append("trails reordered on the map")
    return out


def diff_badges(before: list | None, after: list) -> list[str]:
    was = {b["id"]: b for b in before or []}
    out = []
    for b in after:
        old = was.get(b["id"])
        if not old:
            out.append(f"new badge “{b['name']}”")
        elif bool(old.get("retired")) != bool(b.get("retired")):
            out.append(f"{'retired' if b.get('retired') else 'brought back'} “{b['name']}”")
        elif old != b:
            out.append(f"edited “{b['name']}”")
    return out


def diff_voices(before: dict | None, after: dict) -> list[str]:
    """CMS-10: recordings added, replaced or removed, by line and buddy."""
    was = before or {}
    out = []
    for line in sorted(set(was) | set(after)):
        a, b = was.get(line, {}), after.get(line, {})
        for buddy in sorted(set(a) | set(b)):
            if buddy not in a:
                out.append(f"recorded {line} for {buddy.title()}")
            elif buddy not in b:
                out.append(f"removed {line} for {buddy.title()}")
            elif a[buddy] != b[buddy]:
                out.append(f"re-recorded {line} for {buddy.title()}")
    return out


def diff_sounds(before: dict | None, after: dict) -> list[str]:
    """CMS-11: sound effects replaced or reset to the built-in ones."""
    was = before or {}
    out = []
    for slot in SOUND_SLOTS:
        if was.get(slot) == after.get(slot):
            continue
        out.append(f"new sound for {slot}" if after.get(slot) else f"{slot} back to the built-in sound")
    return out


def diff_brand(before: dict | None, after: dict) -> list[str]:
    """CMS-16: brand pictures replaced or reset to the built-in ones."""
    was = before or {}
    out = []
    for slot in BRAND_SLOT_IDS:
        a, b = (was.get(slot) or {}).get("asset"), (after.get(slot) or {}).get("asset")
        if a != b:
            out.append(f"new picture for {slot}" if b else f"{slot} back to the built-in one")
    return out


def draft_changes(db: DbSession) -> list[dict]:
    """What the draft changes, one entry per unit, the map and the badges (the draft banner and
    the reviewer's list, CMS-06)."""
    d = draft_version(db)
    if not d:
        return []
    live = docs(db, None)
    held = held_groups(db, d)
    linked = linked_groups(db, d)
    out = []
    for doc in db.scalars(
        select(ContentDoc).where(ContentDoc.version_id == d.id).order_by(ContentDoc.kind, ContentDoc.key)
    ):
        before = live.get((doc.kind, doc.key))
        if doc.kind == "unit":
            lines = diff_unit(before.data if before else None, doc.data)
            title = doc.data["title"]
        elif doc.kind == "catalogue":
            lines, title = diff_catalogue(before.data if before else None, doc.data), "Map & trails"
            # Unit titles and bands are mirrored here from the unit; those show on the unit.
        elif doc.kind == "badges":
            lines, title = diff_badges(before.data if before else None, doc.data), "Badges"
        elif doc.kind == "sounds":
            lines, title = diff_sounds(before.data if before else None, doc.data), "Sound effects"
        elif doc.kind == "brand":
            lines, title = diff_brand(before.data if before else None, doc.data), "Logo, icons and splash"
        elif doc.kind == "voices":
            lines, title = diff_voices(before.data if before else None, doc.data), "Voices"
        else:
            continue
        if lines:
            gid = group_id(doc.kind, doc.key)
            out.append(
                {
                    "id": gid,
                    "kind": doc.kind,
                    "unit": doc.key,
                    "title": title,
                    "changes": lines,
                    "by": doc.updated_by,
                    "held": gid in held,
                    "linked": sorted(linked.get(gid, set()) - {gid}),
                }
            )
    return out


# --- CMS-17: choosing what goes into the next release --------------------------------------


def group_id(kind: str, key: str) -> str:
    """A change in the list. A unit's picture list (assets) goes with the unit."""
    return f"unit:{key}" if kind == "assets" else f"{kind}:{key}"


def held_groups(db: DbSession, d: ContentVersion) -> set[str]:
    row = db.scalar(
        select(ContentDoc).where(
            ContentDoc.version_id == d.id, ContentDoc.kind == HELD[0], ContentDoc.key == HELD[1]
        )
    )
    return set(row.data.get("groups", [])) if row else set()


def linked_groups(db: DbSession, d: ContentVersion) -> dict[str, set[str]]:
    """A new unit and the map entry that adds it go out together: publishing one without the
    other would leave a trail pointing at a unit children don't have (or the reverse)."""
    cat = db.scalar(
        select(ContentDoc).where(
            ContentDoc.version_id == d.id, ContentDoc.kind == "catalogue", ContentDoc.key == "catalogue"
        )
    )
    if not cat:
        return {}
    live = docs(db, None).get(("catalogue", "catalogue"))
    had = {e["id"] for sub in (live.data["subjects"] if live else []) for e in sub["units"]}
    new = {e["id"] for sub in cat.data["subjects"] for e in sub["units"]} - had
    if not new:
        return {}
    group = {"catalogue:catalogue", *(f"unit:{u}" for u in new)}
    return {g: group for g in group}


def set_held(db: DbSession, d: ContentVersion, gid: str, held: bool, who: str) -> set[str]:
    """Hold a change back from the next release, or put it back in. Linked changes move together."""
    groups = held_groups(db, d)
    together = linked_groups(db, d).get(gid, {gid})
    groups = (groups | together) if held else (groups - together)
    put_doc(db, d, HELD[0], HELD[1], {"groups": sorted(groups)}, who)
    return groups


def park_held(db: DbSession, d: ContentVersion) -> ContentVersion | None:
    """Before publishing: move the held-back changes to a parked version, so only the rest ships.
    After publishing, the parked version becomes the next draft, its changes still held back so
    a later publish never sends them by surprise."""
    groups = held_groups(db, d)
    marker = db.scalar(
        select(ContentDoc).where(
            ContentDoc.version_id == d.id, ContentDoc.kind == HELD[0], ContentDoc.key == HELD[1]
        )
    )
    moving = [
        x
        for x in db.scalars(select(ContentDoc).where(ContentDoc.version_id == d.id))
        if x.kind != HELD[0] and group_id(x.kind, x.key) in groups
    ]
    if not moving:
        if marker:
            db.delete(marker)
            db.flush()
        return None
    parked = ContentVersion(status=PARKED, created_by=d.created_by)
    db.add(parked)
    db.flush()
    for x in [*moving, marker]:
        x.version_id = parked.id
    db.flush()
    return parked


# --- Content packs (CNT-02): the same shape as packages/content/scripts/packs.js ---------


def ships_on(channel: str, unit: dict) -> bool:
    return unit["status"] == "ready" or (channel == "preview" and unit["status"] == "draft")


def _upload_ok(db: DbSession, media_id: str) -> bool:
    up = db.get(ContentAsset, media_id)
    return bool(up and up.status == "ready" and up.approval == "approved")


def asset_problems(db: DbSession, current: dict) -> list[str]:
    """Production packs can't include unapproved assets (CNT-03): uploaded pictures, island
    art for trails children see (CMS-05) and badge art (CMS-08) included."""
    out = []
    cat = current[("catalogue", "catalogue")].data
    for s in cat["subjects"]:
        shipping = False
        for entry in s["units"]:
            u = current.get(("unit", entry["id"]))
            if not u or not ships_on("production", u.data):
                continue
            shipping = True
            used = {i.get("image") for i in u.data["items"] if i.get("image")}
            man = current.get(("assets", entry["id"]))
            for a in man.data["assets"] if man else []:
                if a["id"] not in used:
                    continue
                if a["path"].startswith(UPLOAD_PREFIX):
                    if not _upload_ok(db, a["path"][len(UPLOAD_PREFIX) :]):
                        out.append(f'{entry["id"]}: uploaded picture "{a["id"]}" isn\'t approved yet')
                elif a["review_status"] != "approved":
                    out.append(f'{entry["id"]}: asset "{a["id"]}" is {a["review_status"]}')
        if shipping and s.get("art") and not s.get("archived") and not _upload_ok(db, s["art"]):
            out.append(f"{s['id']}: the island art for “{s['name']}” isn't approved yet")
    badges = current.get(BADGES)
    for b in badges.data if badges else []:
        if b.get("art") and not b.get("retired") and not _upload_ok(db, b["art"]):
            out.append(f"badge {b['id']}: the art for “{b['name']}” isn't approved yet")
    brand = current.get(BRAND)
    for slot, v in (brand.data if brand else {}).items():
        if v and v.get("asset") and not _upload_ok(db, v["asset"]):
            out.append(f"brand {slot}: the picture isn't approved yet")
    return out


def _js(obj) -> str:
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False)


def build_packs(current: dict, channel: str, release: str) -> tuple[dict, list[tuple[str, str]]]:
    cat = current[("catalogue", "catalogue")].data
    files, packs = [], []
    for s in cat["subjects"]:
        ships = []
        for entry in s["units"]:
            u = current.get(("unit", entry["id"]))
            if u and ships_on(channel, u.data):
                ships.append((entry, u.data))
        if not ships:
            continue
        ids = [u["id"] for _, u in ships]
        body = {
            "schema": "pack/1",
            "subject": {**s, "units": [e for e in s["units"] if e["id"] in ids]},
            "units": [u for _, u in ships],
            "assets": {
                uid: (
                    current[("assets", uid)].data
                    if ("assets", uid) in current
                    else {"schema": "assets/1", "assets": []}
                )
                for uid in ids
            },
        }
        # Byte for byte what `pnpm content packs:build` makes (JSON.stringify), so the imported
        # version gives exactly today's packs (CMS-02).
        h = hashlib.sha256(_js(body).encode()).hexdigest()[:16]
        text = _js({**body, "release": release, "hash": h})
        name = f"{s['id']}.{h}.json"
        files.append((name, text))
        packs.append({"subject": s["id"], "hash": h, "bytes": len(text.encode()), "file": name, "units": ids})
    # CMS-05: the map travels in the manifest (order, archived trails, art, new trails).
    shipping = {p["subject"]: p["units"] for p in packs}
    mapped = [
        {**s, "units": [e for e in s["units"] if e["id"] in shipping[s["id"]]]}
        for s in cat["subjects"]
        if s["id"] in shipping
    ]
    manifest = {"schema": "packs/1", "release": release, "channel": channel, "packs": packs, "map": mapped}
    badges = current.get(BADGES)
    if badges:  # CMS-08: the built-in badges, one small file every device downloads
        body = {"schema": "badges/1", "badges": badges.data}
        h = hashlib.sha256(_js(body).encode()).hexdigest()[:16]
        text = _js({**body, "release": release, "hash": h})
        name = f"badges.{h}.json"
        files.append((name, text))
        manifest["badges"] = {"hash": h, "bytes": len(text.encode()), "file": name}
    # CMS-12: recordings travel as one small file per buddy (a device takes only its children's
    # buddies), and the sound effects as one file; the audio itself is fetched by asset id.
    voices = current.get(VOICES)
    if voices and voices.data:
        manifest["voices"] = {}
        for buddy in ("zip", "tumi", "jumbo", "kiki"):
            rec = {line: by[buddy] for line, by in sorted(voices.data.items()) if buddy in by}
            if not rec:
                continue
            body = {"schema": "voices/1", "buddy": buddy, "recordings": rec}
            h = hashlib.sha256(_js(body).encode()).hexdigest()[:16]
            text = _js({**body, "release": release, "hash": h})
            name = f"voices-{buddy}.{h}.json"
            files.append((name, text))
            seconds = sum(r.get("seconds") or 0 for r in rec.values())
            manifest["voices"][buddy] = {
                "hash": h,
                "bytes": len(text.encode()),
                "file": name,
                "count": len(rec),
                "seconds": round(seconds, 1),
            }
    sounds = current.get(SOUNDS)
    if sounds and sounds.data:
        body = {"schema": "sounds/1", "sounds": sounds.data}
        h = hashlib.sha256(_js(body).encode()).hexdigest()[:16]
        text = _js({**body, "release": release, "hash": h})
        name = f"sounds.{h}.json"
        files.append((name, text))
        manifest["sounds"] = {"hash": h, "bytes": len(text.encode()), "file": name}
    brand = current.get(BRAND)
    if brand and brand.data:
        body = {"schema": "brand/1", "brand": brand.data}
        h = hashlib.sha256(_js(body).encode()).hexdigest()[:16]
        text = _js({**body, "release": release, "hash": h})
        name = f"brand.{h}.json"
        files.append((name, text))
        manifest["brand"] = {"hash": h, "bytes": len(text.encode()), "file": name}
    return manifest, files


def release_name(version: int, now: datetime | None = None) -> str:
    now = now or datetime.now(UTC)
    return f"{now:%Y.%m}.cms{version}"


def publish_packs(storage, current: dict, release: str) -> list[str]:
    """Packs first, manifest last, so a device never sees a manifest pointing at a missing pack."""
    done = []
    for channel in ("production", "preview"):
        manifest, files = build_packs(current, channel, release)
        for name, text in files:
            storage.put_key(f"packs/{name}", text.encode())
            done.append(name)
        storage.put_key(manifest_key(channel), json.dumps(manifest, indent=2).encode())
        done.append(f"manifest-{channel}.json")
    return done
