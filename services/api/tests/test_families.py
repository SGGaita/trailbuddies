from tests.conftest import LATER, LEARNER, NOW, POLICY, family_with_consent, learner_body, sign_in


def test_family_setup_and_me(client, outbox):
    fam = family_with_consent(client, outbox)
    assert fam["country"] == "KE" and fam["role"] == "owner"
    assert fam["settings"]["goal"] == 2
    me = client.get("/me").json()
    assert me["families"][0]["consent"]["policy_version"] == POLICY


def test_learners_need_consent(client, outbox):
    sign_in(client, outbox)
    fam = client.post("/families", json={"name": "F", "country": "KE"}).json()
    r = client.put(f"/families/{fam['id']}/learners/{LEARNER}", json=learner_body())
    assert r.status_code == 403


def test_consent_rules(client, outbox):
    sign_in(client, outbox)
    fam = client.post("/families", json={"name": "F", "country": "KE"}).json()
    url = f"/families/{fam['id']}/consents"
    assert (
        client.post(
            url, json={"policy_version": "old", "scopes": {"progress": True}, "agreed": True}
        ).status_code
        == 409
    )
    assert (
        client.post(
            url, json={"policy_version": POLICY, "scopes": {"progress": False}, "agreed": True}
        ).status_code
        == 422
    )
    assert (
        client.post(
            url, json={"policy_version": POLICY, "scopes": {"progress": True}, "agreed": False}
        ).status_code
        == 422
    )


def test_learner_create_update_last_edit_wins(client, outbox):
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    assert client.put(url, json=learner_body()).json()["name"] == "Zawadi"
    # an older edit from another device loses
    assert (
        client.put(url, json=learner_body(name="Old", updated_at="2030-01-01T09:00:00Z")).json()["name"]
        == "Zawadi"
    )
    r = client.put(
        url, json=learner_body(name="  Zawadi   W ", buddy="zip", interests=["animals"], updated_at=LATER)
    )
    assert r.json()["name"] == "Zawadi W" and r.json()["buddy"] == "zip"
    assert client.get(f"/families/{fam['id']}").json()["learners"][0]["interests"] == ["animals"]


def test_learner_data_is_minimal_and_validated(client, outbox):
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    assert client.put(url, json=learner_body(surname="X")).status_code == 422
    assert client.put(url, json=learner_body(birth_month=13)).status_code == 422
    assert client.put(url, json=learner_body(birth_year=2999)).status_code == 422
    assert client.put(f"/families/{fam['id']}/learners/not-a-ulid", json=learner_body()).status_code == 422


def test_adult_added_with_add_me_too_may_skip_the_birth_date(client, outbox):
    """ONB-08: an adult may give no birth date; a learner never has half of one."""
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    r = client.put(url, json=learner_body(name="Grace", birth_year=None, birth_month=None))
    assert r.status_code == 200, r.text
    assert r.json()["birth_year"] is None and r.json()["birth_month"] is None
    learner = client.get(f"/families/{fam['id']}").json()["learners"][0]
    assert learner["birth_year"] is None
    assert (
        client.put(url, json=learner_body(birth_year=2018, birth_month=None, updated_at=LATER)).status_code
        == 422
    )
    assert (
        client.put(url, json=learner_body(birth_year=None, birth_month=4, updated_at=LATER)).status_code
        == 422
    )


def test_treasure_room_layout_saves_and_is_checked(client, outbox):
    """RWD-06: the room layout syncs with the learner; odd spots or ids are refused."""
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    assert client.put(url, json=learner_body()).json()["room"] == {
        "spots": {},
        "wallpaper": None,
        "floor": None,
        "cards": None,
        "trail": None,
    }
    room = {"spots": {"1": "painting", "2": "kitten"}, "wallpaper": "wall-stars", "floor": None}
    room |= {"cards": "cards-space", "trail": "trail-flags"}  # RWD-10
    r = client.put(url, json=learner_body(room=room, updated_at=LATER))
    assert r.status_code == 200, r.text
    assert client.get(f"/families/{fam['id']}").json()["learners"][0]["room"] == room
    assert (
        client.put(url, json=learner_body(room={"spots": {"9": "rug"}}, updated_at=LATER)).status_code == 422
    )
    assert (
        client.put(url, json=learner_body(room={"spots": {"1": "<b>"}}, updated_at=LATER)).status_code == 422
    )


def test_family_settings_and_pin_last_edit_wins(client, outbox):
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}"
    pin = {"salt": "a" * 22, "hash": "b" * 43, "iterations": 150000}
    r = client.patch(url, json={"settings": {"goal": 3, "limit": 30}, "pin": pin, "updated_at": LATER})
    assert r.json()["settings"]["goal"] == 3 and r.json()["pin"] == pin
    r = client.patch(url, json={"settings": {"goal": 1}, "updated_at": NOW})
    assert r.json()["settings"]["goal"] == 3
    r = client.patch(url, json={"clear_pin": True, "updated_at": "2030-01-01T12:00:00Z"})
    assert r.json()["pin"] is None
    assert client.patch(url, json={"settings": {"goal": 9}, "updated_at": LATER}).status_code == 422


def test_other_families_are_invisible(client, outbox):
    fam = family_with_consent(client, outbox)
    client.post("/auth/logout")
    sign_in(client, outbox, "other@example.com")
    assert client.get(f"/families/{fam['id']}").status_code == 404
    assert client.put(f"/families/{fam['id']}/learners/{LEARNER}", json=learner_body()).status_code == 404


def test_delete_learner(client, outbox):
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    client.put(url, json=learner_body())
    assert client.delete(url).status_code == 204
    assert client.get(f"/families/{fam['id']}").json()["learners"] == []


def test_policy_summary(client):
    p = client.get("/policy").json()
    assert p["version"] == POLICY and p["scopes"]["progress"]["required"] is True


def test_saving_goal_and_cap_setting(client, outbox):
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    assert client.put(url, json=learner_body(wish="crown")).json()["wish"] == "crown"
    assert fam["settings"]["treasure_cap"] is True
    r = client.patch(
        f"/families/{fam['id']}", json={"settings": {"treasure_cap": False}, "updated_at": LATER}
    )
    assert r.json()["settings"]["treasure_cap"] is False


def test_a_lesson_plan_for_one_child_is_ids_only(client, outbox):
    """PAR-09/10: hidden trails and units, skipped lessons and unit order sync like other choices."""
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    assert client.put(url, json=learner_body()).json()["lesson_plan"] == {
        "hidden": [],
        "skipped": [],
        "order": {},
    }
    plan = {
        "hidden": ["letters", "counting-6-10"],
        "skipped": ["counting-1-5-2"],
        "order": {"shapes": ["shapes-around-us", "circles-and-squares"]},
    }
    r = client.put(url, json=learner_body(lesson_plan=plan, updated_at=LATER))
    assert r.status_code == 200 and r.json()["lesson_plan"] == plan
    # Only content ids: no free text, no notes about the child.
    assert (
        client.put(
            url, json=learner_body(lesson_plan={"hidden": ["Amani is slow"]}, updated_at=LATER)
        ).status_code
        == 422
    )
    assert client.put(url, json=learner_body(lesson_plan={"note": "x"}, updated_at=LATER)).status_code == 422


def test_a_quiet_buddy_is_kept_and_nothing_else_is_accepted(client, outbox):
    """BUD-10: a teen or adult can make the buddy quiet; it's the only other value."""
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    body = learner_body(name="Nia", birth_year=2012)
    assert client.put(url, json=body).json()["buddy_mode"] is None
    r = client.put(url, json=body | {"buddy_mode": "quiet", "updated_at": LATER})
    assert r.status_code == 200 and r.json()["buddy_mode"] == "quiet"
    assert (
        client.put(url, json=body | {"buddy_mode": "loud", "updated_at": "2031-01-01T00:00:00Z"}).status_code
        == 422
    )


def test_library_categories_save_and_old_apps_keep_them(client, outbox):
    """BLD-13: categories sync with the settings; an app that doesn't know them can't wipe them."""
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}"
    a, b = "01JB0000000000000000000AAA", "01JB0000000000000000000BBB"
    library = {
        "categories": [{"id": "01JB0000000000000000000CCC", "name": "Term 1", "lessons": [b]}],
        "loose": [a],
    }
    r = client.patch(url, json={"settings": {"library": library}, "updated_at": LATER})
    assert r.status_code == 200, r.text
    assert client.get(url).json()["settings"]["library"] == library
    later = "2099-01-01T00:00:00+00:00"
    r = client.patch(url, json={"settings": {"goal": 3}, "updated_at": later})
    assert (r.json()["settings"]["goal"], r.json()["settings"]["library"]) == (3, library)
    for bad in (
        {"categories": [{**library["categories"][0], "name": ""}], "loose": []},
        {"categories": [{**library["categories"][0], "name": "x" * 41}], "loose": []},
        {"categories": [], "loose": ["<b>"]},
        {"categories": library["categories"] * 21, "loose": []},
    ):
        r = client.patch(url, json={"settings": {"library": bad}, "updated_at": "2099-01-02T00:00:00+00:00"})
        assert r.status_code == 422, bad
