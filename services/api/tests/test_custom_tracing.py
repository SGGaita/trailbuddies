"""BLD-17: grown-ups' own tracing on lesson cards: drawings, library shapes and names."""

from types import SimpleNamespace

from app.shares import lesson_package
from tests.conftest import LEARNER, NOW, family_with_consent, learner_body

L1 = "01JB0000000000000000000P11"
KITE = [[[50, 10], [80, 50], [50, 90], [20, 50], [50, 10]], [[50, 90], [55, 96]]]


def body(cards):
    return {
        "title": "Our tracing",
        "template": "learn",
        "cards": cards,
        "assigned": [LEARNER],
        "updated_at": NOW,
    }


def test_cards_keep_a_drawing_a_shape_or_a_name(client, outbox):
    fid = family_with_consent(client, outbox)["id"]
    client.put(f"/families/{fid}/learners/{LEARNER}", json=learner_body())
    cards = [
        {"id": "k1", "label": "kite", "emoji": "🪁", "trace": {"strokes": KITE}},
        {"id": "k2", "label": "heart", "trace": {"shape": "heart"}},
        {"id": "k3", "label": "Amani", "trace": {"text": "Amani"}},
    ]
    r = client.put(f"/families/{fid}/lessons/{L1}", json=body(cards))
    assert r.status_code == 200, r.text
    saved = {c["id"]: c.get("trace") for c in r.json()["cards"]}
    assert saved == {"k1": {"strokes": KITE}, "k2": {"shape": "heart"}, "k3": {"text": "Amani"}}


def test_bad_tracing_is_refused(client, outbox):
    fid = family_with_consent(client, outbox)["id"]
    bad = [
        {"strokes": [[[50, 10], [500, 10]]]},  # off the box
        {"shape": "dragon"},
        {"text": "Amani <3"},
        {"shape": "heart", "text": "Amani"},  # one kind only
        {"strokes": [[[1, 1], [2, 2]]] * 9},  # at most 8 strokes
    ]
    for trace in bad:
        cards = [
            {"id": "k1", "label": "x", "trace": trace},
            {"id": "k2", "label": "y"},
            {"id": "k3", "label": "z"},
        ]
        assert client.put(f"/families/{fid}/lessons/{L1}", json=body(cards)).status_code == 422, trace


def test_shares_carry_drawings_and_shapes_but_never_a_name():
    lesson = SimpleNamespace(
        title="T",
        template="learn",
        question=None,
        puzzle_card=None,
        options={},
        cards=[
            {"id": "k1", "label": "kite", "trace": {"strokes": KITE}},
            {"id": "k2", "label": "heart", "trace": {"shape": "heart"}},
            {"id": "k3", "label": "my name", "trace": {"text": "Amani"}},
        ],
    )
    cards = lesson_package(lesson, voice=False, removed=set())["cards"]
    assert cards[0]["trace"] == {"strokes": KITE}
    assert cards[1]["trace"] == {"shape": "heart"}
    assert "trace" not in cards[2]
