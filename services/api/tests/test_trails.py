"""BLD-11: custom trails, family lessons chained into a mini-trail with a checkpoint game."""

import io
import json
import zipfile

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import CustomTrail, EditHistory, Family
from tests.conftest import LATER, LEARNER, NOW, POLICY, sign_in
from tests.test_lessons_media import storage  # noqa: F401  (fixture)
from tests.test_sprint11 import LEO, OLDER, family_with_kids

T1 = "01JB0000000000000000000T01"
LA = "01JB0000000000000000000PA1"
LB = "01JB0000000000000000000PB1"
LC = "01JB0000000000000000000PC1"


def trail(**over):
    body = {
        "title": "  Our trip   to the coast ",
        "lessons": [LA, LB, LC],
        "checkpoint": "jigsaw",
        "assigned": [LEARNER],
        "updated_at": NOW,
    }
    body.update(over)
    return body


def test_a_trail_keeps_its_lessons_in_order_and_the_newest_edit_wins(client, outbox, engine):
    _, fid = family_with_kids(client, outbox)
    r = client.put(f"/families/{fid}/trails/{T1}", json=trail())
    assert r.status_code == 200, r.text
    assert r.json() | {"updated_at": None} == {
        "id": T1,
        "title": "Our trip to the coast",
        "lessons": [LA, LB, LC],
        "checkpoint": "jigsaw",
        "assigned": [LEARNER],
        "updated_at": None,
    }
    newer = client.put(f"/families/{fid}/trails/{T1}", json=trail(lessons=[LC, LA], updated_at=LATER))
    assert newer.json()["lessons"] == [LC, LA]
    older = client.put(f"/families/{fid}/trails/{T1}", json=trail(checkpoint="none", updated_at=OLDER))
    assert older.json()["checkpoint"] == "jigsaw"
    with Session(engine) as db:
        kept = db.scalars(select(EditHistory).where(EditHistory.entity == "trail")).all()
        assert sorted(k.reason for k in kept) == ["lost", "replaced"]
    assert [x["id"] for x in client.get(f"/families/{fid}/trails").json()["trails"]] == [T1]
    assert client.delete(f"/families/{fid}/trails/{T1}").status_code == 204
    assert client.get(f"/families/{fid}/trails").json()["trails"] == []
    assert client.delete(f"/families/{fid}/trails/{T1}").status_code == 404


def test_a_trail_needs_two_to_six_lessons_and_this_familys_children(client, outbox):
    _, fid = family_with_kids(client, outbox)
    later = "2031-01-01T00:00:00Z"
    bad = [
        trail(lessons=[LA]),
        trail(lessons=[LA, LA]),
        trail(lessons=[LA, LB, LC, LA[:-1] + "2", LA[:-1] + "3", LA[:-1] + "4", LA[:-1] + "5"]),
        trail(checkpoint="maze"),
        trail(title=""),
        trail(assigned=[]),
        trail(assigned=["01JB0000000000000000000099"]),
        trail(lessons=[LA, "not-a-ulid"]),
    ]
    for body in bad:
        assert (
            client.put(f"/families/{fid}/trails/{T1}", json=body | {"updated_at": later}).status_code == 422
        )
    assert client.put(f"/families/{fid}/trails/not-a-ulid", json=trail()).status_code == 422
    assert client.put(f"/families/{fid}/trails/{T1}", json=trail(assigned=[LEARNER, LEO])).status_code == 200


def test_another_family_cant_see_or_use_a_trail(client, outbox):
    _, fid = family_with_kids(client, outbox)
    client.put(f"/families/{fid}/trails/{T1}", json=trail())
    other = TestClient(client.app)
    sign_in(other, outbox, "tom@example.com")
    fam = other.post("/families", json={"name": "Otieno family", "country": "ke"}).json()
    other.post(
        f"/families/{fam['id']}/consents",
        json={"policy_version": POLICY, "scopes": {"progress": True}, "agreed": True},
    )
    assert other.get(f"/families/{fid}/trails").status_code in (403, 404)
    assert other.delete(f"/families/{fid}/trails/{T1}").status_code in (403, 404)
    # Its id is taken, and its children aren't theirs.
    assert other.put(f"/families/{fam['id']}/trails/{T1}", json=trail()).status_code == 422


def test_trails_are_exported_and_deleted_with_the_family(
    client,
    outbox,
    engine,
    storage,  # noqa: F811
):
    from app.privacy import build_export, purge_family
    from app.storage import get_storage

    _, fid = family_with_kids(client, outbox)
    client.put(f"/families/{fid}/trails/{T1}", json=trail())
    with Session(engine) as db:
        data = build_export(db, get_storage(), db.get(Family, fid))
        record = json.loads(zipfile.ZipFile(io.BytesIO(data)).read("family.json"))
        assert [x["title"] for x in record["trails"]] == ["Our trip to the coast"]
        purge_family(db, get_storage(), fid)
        db.commit()
        assert db.scalars(select(CustomTrail)).all() == []
