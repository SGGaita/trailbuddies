"""CMS-14: the owner reviews every built-in unit one by one, without hiding anything from children."""

from tests.test_cms import EDITOR, MOD, REVIEWER, as_, first_admin, imported, staff_team  # noqa: F401

UNIT = "where-animals-live"


def test_every_unit_starts_to_review_and_is_checked_one_by_one(client, outbox, first_admin):  # noqa: F811
    imported(client, outbox)
    assert client.get("/admin/content/checks").json() == {"checks": {}}

    r = client.put(f"/admin/content/checks/{UNIT}", json={"state": "ok"})
    assert r.status_code == 200, r.text
    assert r.json()["check"]["state"] == "ok"
    # Needs changes needs a note.
    assert client.put("/admin/content/checks/wild-animals", json={"state": "changes"}).status_code == 422
    r = client.put(
        "/admin/content/checks/wild-animals", json={"state": "changes", "note": "Purple fact is wrong"}
    )
    assert r.json()["check"]["note"] == "Purple fact is wrong"
    checks = client.get("/admin/content/checks").json()["checks"]
    assert set(checks) == {UNIT, "wild-animals"}
    assert checks[UNIT]["by"]

    # Back to review clears it; an unknown unit is a 404.
    client.put("/admin/content/checks/wild-animals", json={"state": "to-review"})
    assert set(client.get("/admin/content/checks").json()["checks"]) == {UNIT}
    assert client.put("/admin/content/checks/nope", json={"state": "ok"}).status_code == 404

    # Checking never changes what children can play: the unit keeps its status.
    unit = client.get(f"/admin/content/units/{UNIT}").json()["unit"]
    assert unit["status"] == "ready"


def test_an_edit_puts_a_checked_unit_back_on_the_list(client, outbox, first_admin):  # noqa: F811
    imported(client, outbox)
    client.put(f"/admin/content/checks/{UNIT}", json={"state": "ok"})
    doc = client.get(f"/admin/content/units/{UNIT}").json()
    unit = {**doc["unit"], "summary": doc["unit"]["summary"] + " Now with more."}
    assert client.put(f"/admin/content/units/{UNIT}", json={"unit": unit}).status_code == 200
    assert UNIT not in client.get("/admin/content/checks").json()["checks"]


def test_only_reviewers_and_admins_check(client, outbox, first_admin):  # noqa: F811
    imported(client, outbox)
    staff_team(client, outbox)
    as_(client, outbox, EDITOR)
    assert client.get("/admin/content/checks").status_code == 200
    assert client.put(f"/admin/content/checks/{UNIT}", json={"state": "ok"}).status_code == 403
    as_(client, outbox, REVIEWER)
    assert client.put(f"/admin/content/checks/{UNIT}", json={"state": "ok"}).status_code == 200
    as_(client, outbox, MOD)
    assert client.get("/admin/content/checks").status_code == 403
