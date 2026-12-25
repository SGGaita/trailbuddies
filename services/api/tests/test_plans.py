"""PAY-01: plans, prices and discounts set by staff; free is for families only."""

from datetime import timedelta

import pytest
from sqlalchemy import create_engine, insert, text
from sqlalchemy.exc import IntegrityError

from alembic import command
from app.db import utcnow
from app.models import Plan
from app.settings import get_settings
from tests.conftest import LEARNER, family_with_consent, learner_body, sign_in
from tests.test_migrations import alembic_config

ADMIN = "steve@trailbuddies.africa"
KES = {"currency": "KES", "month": 59000, "year": 490000}
FAMILY = {
    "audience": "family",
    "name": "Family Plus",
    "prices": [KES],
    "trial_days": 14,
    "limits": {"learners": 6, "devices": 6, "lessons": None, "cards": None},
    "features": ["All games"],
}
ROOM = {
    "audience": "classroom",
    "name": "Classroom",
    "prices": [{"currency": "KES", "month": None, "year": 1200000}],
    "limits": {"teachers": 1, "classes": None, "students": 40},
}
OFF = {"name": "Launch", "kind": "percent", "value": 20}


@pytest.fixture(autouse=True)
def first_admin(monkeypatch):
    monkeypatch.setattr(get_settings(), "admin_emails", ADMIN)


def add(client, body):
    r = client.post("/admin/plans", json=body)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def go(client, pid, status="live"):
    return client.post(f"/admin/plans/{pid}/status", json={"status": status})


def test_admin_makes_a_plan_and_families_see_it_once_live(client, outbox):
    assert client.get("/admin/plans").status_code == 401
    sign_in(client, outbox)
    assert client.get("/admin/plans").status_code == 403
    sign_in(client, outbox, ADMIN)
    pid = add(client, FAMILY)
    assert pid == "family-plus"
    assert add(client, FAMILY) == "family-plus-2"
    assert client.get("/plans").json()["plans"] == []
    assert go(client, pid).status_code == 200
    seen = client.get("/plans").json()["plans"]
    assert [p["id"] for p in seen] == [pid]
    assert seen[0]["prices"] == [KES]
    new = {**FAMILY, "prices": [{**KES, "month": 69000}]}
    assert client.put(f"/admin/plans/{pid}", json=new).json()["prices"][0]["month"] == 69000
    log = client.get("/admin/staff").json()["log"][0]
    assert log["action"] == "plan_save"
    assert log["detail"]["prices"]["from"] == [KES]
    # A live plan can't lose its last price, and only a draft can be deleted.
    assert client.put(f"/admin/plans/{pid}", json={**FAMILY, "prices": []}).status_code == 422
    assert client.delete(f"/admin/plans/{pid}").status_code == 409
    assert client.delete("/admin/plans/family-plus-2").status_code == 204
    assert go(client, pid, "archived").status_code == 200
    assert client.get("/plans").json()["plans"] == []


def test_a_classroom_plan_is_never_free(client, outbox, engine):
    sign_in(client, outbox, ADMIN)
    assert client.post("/admin/plans", json={**ROOM, "prices": [], "free": True}).status_code == 422
    assert client.post("/admin/plans", json={**ROOM, "trial_days": 14}).status_code == 422
    zero = [{"currency": "KES", "month": 0, "year": None}]
    assert client.post("/admin/plans", json={**ROOM, "prices": zero}).status_code == 422
    draft = add(client, {**ROOM, "name": "No price", "prices": []})
    assert go(client, draft).status_code == 422
    pid = add(client, ROOM)
    assert client.put(f"/admin/plans/{pid}", json={**ROOM, "prices": [], "free": True}).status_code == 422
    assert client.post("/admin/discounts", json={**OFF, "value": 100}).status_code == 422
    whole = {**OFF, "kind": "amount", "value": 1200000, "currency": "KES"}
    assert client.post("/admin/discounts", json=whole).status_code == 422
    # A price can't drop under a discount that already covers it.
    assert client.post("/admin/discounts", json={**whole, "value": 500000}).status_code == 201
    low = [{"currency": "KES", "month": None, "year": 400000}]
    assert client.put(f"/admin/plans/{pid}", json={**ROOM, "prices": low}).status_code == 422
    # The database refuses it too.
    row = {"id": "x", "audience": "classroom", "name": "X", "free": True, "updated_at": utcnow()}
    with pytest.raises(IntegrityError), engine.begin() as c:
        c.execute(insert(Plan).values(**row))


def test_discounts_show_only_while_they_run_and_codes_stay_secret(client, outbox):
    sign_in(client, outbox, ADMIN)
    today = utcnow().date()
    day = lambda n: (today + timedelta(days=n)).isoformat()  # noqa: E731
    for body in (
        {**OFF, "name": "Now", "starts_on": day(0), "ends_on": day(0)},
        {**OFF, "name": "Over", "ends_on": day(-1)},
        {**OFF, "name": "Later", "starts_on": day(1)},
        {**OFF, "name": "Paused", "active": False},
        {**OFF, "name": "Friends", "code": "FRIENDS"},
    ):
        assert client.post("/admin/discounts", json=body).status_code == 201
    assert [d["name"] for d in client.get("/plans").json()["discounts"]] == ["Now"]
    assert client.post("/admin/discounts", json={**OFF, "code": "FRIENDS"}).status_code == 422
    assert client.post("/admin/discounts", json={**OFF, "plans": ["nope"]}).status_code == 422
    backwards = {**OFF, "starts_on": day(2), "ends_on": day(1)}
    assert client.post("/admin/discounts", json=backwards).status_code == 422
    first = client.get("/admin/plans").json()["discounts"][0]
    did = first.pop("id")
    assert client.put(f"/admin/discounts/{did}", json={**first, "active": False}).json()["active"] is False
    assert client.delete(f"/admin/discounts/{did}").status_code == 204


def test_a_published_plan_sets_the_family_limits(client, outbox, engine):
    fam = family_with_consent(client, outbox)
    assert (fam["learner_limit"], fam["device_limit"]) == (6, 6)
    limits = {"learners": 1, "devices": 3, "lessons": None, "cards": None}
    base = {"audience": "family", "name": "Family", "free": False, "prices": [KES], "limits": limits}
    with engine.begin() as c:
        c.execute(insert(Plan).values(id="family", status="draft", updated_at=utcnow(), **base))
    url = f"/families/{fam['id']}"
    assert client.get("/me").json()["families"][0]["learner_limit"] == 6  # a draft changes nothing
    with engine.begin() as c:
        c.execute(text("UPDATE plans SET status = 'live'"))
    mine = client.get("/me").json()["families"][0]
    assert (mine["learner_limit"], mine["device_limit"], mine["plan_name"]) == (1, 3, "Family")
    assert client.put(f"{url}/learners/{LEARNER}", json=learner_body()).status_code in (200, 201)
    other = LEARNER[:-1] + "2"
    assert client.put(f"{url}/learners/{other}", json=learner_body()).status_code == 402
    # A plan families are on stays: archive it instead.
    sign_in(client, outbox, ADMIN)
    assert client.delete("/admin/plans/family").status_code == 409


def test_one_free_plan_at_a_time_and_the_order(client, outbox):
    sign_in(client, outbox, ADMIN)
    free = {**FAMILY, "name": "Free", "free": True, "prices": [], "trial_days": 0}
    a, b = add(client, free), add(client, {**free, "name": "Starter"})
    assert go(client, a).status_code == 200
    assert go(client, b).status_code == 422
    assert client.put("/admin/plans/order", json={"ids": [b, a]}).status_code == 200
    assert [p["id"] for p in client.get("/admin/plans").json()["plans"]] == [b, a]
    assert client.put("/admin/plans/order", json={"ids": [b]}).status_code == 409


def test_before_the_migration_the_app_still_works(client, outbox, engine):
    with engine.begin() as c:
        c.execute(text("DROP TABLE plans"))
    assert client.get("/plans").json() == {"plans": [], "discounts": []}
    assert family_with_consent(client, outbox)["learner_limit"] == 6
    sign_in(client, outbox, ADMIN)
    assert client.get("/admin/plans").status_code == 503


def test_the_migration_starts_with_three_drafts_and_no_prices(tmp_path):
    url = f"sqlite:///{tmp_path / 'm.db'}"
    command.upgrade(alembic_config(url), "head")
    with create_engine(url).connect() as c:
        rows = c.execute(text("SELECT id, audience, free, status, prices FROM plans ORDER BY position")).all()
    assert [tuple(r) for r in rows] == [
        ("free", "family", 1, "draft", "[]"),
        ("family", "family", 0, "draft", "[]"),
        ("classroom", "classroom", 0, "draft", "[]"),
    ]
