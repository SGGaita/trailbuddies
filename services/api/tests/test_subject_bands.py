"""ADP-06: a learner can sit at a different band in one subject."""

from tests.conftest import LATER, LEARNER, family_with_consent, learner_body


def test_a_learner_keeps_a_band_per_subject(client, outbox):
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    r = client.put(url, json=learner_body(bands={"planets": "voyager"}))
    assert r.status_code == 200, r.text
    assert r.json()["bands"] == {"planets": "voyager"}
    # Read back with the family: other subjects have no entry, so they use the age band.
    learners = client.get(f"/families/{fam['id']}").json()["learners"]
    assert learners[0]["bands"] == {"planets": "voyager"}


def test_an_unknown_band_or_subject_is_refused(client, outbox):
    fam = family_with_consent(client, outbox)
    url = f"/families/{fam['id']}/learners/{LEARNER}"
    assert client.put(url, json=learner_body(bands={"planets": "wizard"})).status_code == 422
    assert (
        client.put(url, json=learner_body(bands={"Planets!": "voyager"}, updated_at=LATER)).status_code == 422
    )


def test_apps_from_before_bands_still_save(client, outbox):
    fam = family_with_consent(client, outbox)
    body = learner_body()
    body.pop("bands", None)
    r = client.put(f"/families/{fam['id']}/learners/{LEARNER}", json=body)
    assert r.status_code == 200, r.text
    assert r.json()["bands"] == {}
