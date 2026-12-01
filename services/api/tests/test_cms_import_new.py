"""CNT-05: an admin brings in the trails and units a newer app release ships."""

import copy

from tests.test_cms import (  # noqa: F401  (first_admin is an autouse fixture)
    ADMIN,
    EDITOR,
    REVIEWER,
    as_,
    bundle,
    first_admin,
    staff_team,
)

NEW_ISLANDS = {"plants", "opposites", "transport", "sports", "body", "positions", "directions"}


def older_bundle():
    """Content as it was before the new islands (CNT-05) and without the Wild animals unit."""
    b = bundle(("where-animals-live",))
    cat = copy.deepcopy(b["catalogue"])
    cat["subjects"] = [s for s in cat["subjects"] if s["id"] not in NEW_ISLANDS]
    for s in cat["subjects"]:
        s["units"] = [u for u in s["units"] if u["id"] != "wild-animals"]
    b["catalogue"] = cat
    return b


def test_new_trails_and_units_come_in_as_drafts_and_nothing_else_changes(client, outbox):
    staff_team(client, outbox)
    as_(client, outbox, ADMIN)
    assert client.post("/admin/content/import", json=older_bundle()).status_code == 201

    # An editor changed a unit after the import; bringing in new content must not undo it.
    as_(client, outbox, EDITOR)
    unit = client.get("/admin/content/units/where-animals-live").json()["unit"]
    unit["title"] = "Homes for animals"
    assert client.put("/admin/content/units/where-animals-live", json={"unit": unit}).status_code == 200

    newer = bundle(("where-animals-live", "wild-animals", "plants-around-us"))
    r = client.post("/admin/content/import-new", json=newer)
    assert r.status_code == 200, r.text
    out = r.json()
    assert out["added"] == {"trails": ["plants"], "units": ["wild-animals", "plants-around-us"]}
    subjects = {s["id"]: s for s in out["subjects"]}
    plants = subjects["plants"]
    assert plants["place"] == "Plant Grove"
    assert [(u["id"], u["status"], u["has_content"]) for u in plants["units"]] == [
        ("plants-around-us", "draft", True)
    ]
    wild = next(u for u in subjects["animals"]["units"] if u["id"] == "wild-animals")
    assert wild["status"] == "draft" and wild["has_content"]
    # Only units shipped in the bundle are brought in, never empty catalogue entries.
    assert "transport" not in subjects
    # The editor's change stands.
    assert (
        client.get("/admin/content/units/where-animals-live").json()["unit"]["title"] == "Homes for animals"
    )

    # Running it again adds nothing.
    again = client.post("/admin/content/import-new", json=newer).json()
    assert again["added"] == {"trails": [], "units": []}


def test_bringing_in_needs_an_editor_and_an_import(client, outbox):
    staff_team(client, outbox)
    as_(client, outbox, EDITOR)
    assert client.post("/admin/content/import-new", json=bundle()).status_code == 409
    as_(client, outbox, ADMIN)
    assert client.post("/admin/content/import", json=older_bundle()).status_code == 201
    as_(client, outbox, REVIEWER)
    assert client.post("/admin/content/import-new", json=bundle()).status_code == 403


def test_a_broken_new_unit_is_refused_whole(client, outbox):
    as_(client, outbox, ADMIN)
    assert client.post("/admin/content/import", json=older_bundle()).status_code == 201
    newer = bundle(("wild-animals", "plants-around-us"))
    newer["units"][1]["items"][0]["label"] = ""
    r = client.post("/admin/content/import-new", json=newer)
    assert r.status_code == 422
    assert any("plants-around-us" in p for p in r.json()["detail"]["problems"])
    assert "plants" not in {s["id"] for s in client.get("/admin/content").json()["subjects"]}
