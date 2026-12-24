"""BLD-05: Put in order, Count, Spelling list and Quiz lessons."""

from types import SimpleNamespace

from app.shares import lesson_package
from tests.conftest import NOW, family_with_consent

L1 = "01JB0000000000000000000P11"
CARDS = [{"id": f"k{i}", "label": w} for i, w in enumerate(["cat", "dog", "hen"])]
QUIZ = [{"id": "q1", "q": "Who barks?", "answers": ["k0", "k1", "k2"], "right": "k1"}]


def body(**over):
    return {"title": "Week 1", "template": "spell", "cards": CARDS, "assigned": [], "updated_at": NOW, **over}


def test_new_templates_and_quiz_questions_save(client, outbox):
    fid = family_with_consent(client, outbox)["id"]
    url = f"/families/{fid}/lessons/{L1}"
    for i, template in enumerate(["order", "count", "spell", "quiz"]):
        options = {"quiz": QUIZ} if template == "quiz" else {}
        at = f"2027-01-0{i + 1}T00:00:00+00:00"
        r = client.put(url, json=body(template=template, options=options, updated_at=at))
        assert r.status_code == 200, r.text
        assert (r.json()["template"], r.json()["options"]) == (template, options)


def test_a_quiz_must_use_its_own_cards(client, outbox):
    fid = family_with_consent(client, outbox)["id"]
    bad = [
        {**QUIZ[0], "right": "k9"},
        {**QUIZ[0], "answers": ["k0", "k9"], "right": "k0"},
        {**QUIZ[0], "answers": ["k0"], "right": "k0"},
        {**QUIZ[0], "answers": ["k0", "k0"], "right": "k0"},
        {**QUIZ[0], "q": ""},
    ]
    for q in bad:
        r = client.put(f"/families/{fid}/lessons/{L1}", json=body(template="quiz", options={"quiz": [q]}))
        assert r.status_code == 422, q


def test_questions_travel_in_a_share():
    lesson = SimpleNamespace(
        title="T", template="quiz", question=None, puzzle_card=None, options={"quiz": QUIZ}, cards=CARDS
    )
    assert lesson_package(lesson, False, set())["options"] == {"quiz": QUIZ}
