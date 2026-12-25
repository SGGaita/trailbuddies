"""Request and response shapes. Children's data is minimal by design: a first name or
nickname, birth month and year, and app choices (colour, buddy, interests, levels)."""

from datetime import UTC, date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from .ids import is_ulid

AvatarColor = Literal["coral", "sky", "leaf", "berry", "sun", "night"]
BuddyId = Literal["zip", "tumi", "jumbo", "kiki"]
Difficulty = Literal["auto", "1", "2", "3"]
Band = Literal["seedling", "sprout", "explorer", "voyager", "trailblazer"]
Role = Literal["owner", "parent", "carer", "viewer"]
EventType = Literal[
    "lesson_completed",
    "item_answered",
    "treasure_earned",
    "treasure_spent",
    "badge_awarded",
    "game_finished",
    "wish_requested",
    "wish_approved",
    "wish_declined",
    "wish_delivered",
    "reward_delivered",
    "badge_hidden",
    "birthday_celebrated",
]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class MagicLinkIn(Strict):
    email: EmailStr
    role: Literal["parent", "teacher"] | None = Field(
        default=None,
        description="ONB-13: 'teacher' sends them to teacher set-up, whichever browser opens the link",
    )


class VerifyIn(Strict):
    token: str = Field(min_length=20, max_length=100)


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    google: bool = Field(default=False, description="a Google account is linked (ONB-03)")

    @classmethod
    def of(cls, u) -> "UserOut":
        return cls(id=u.id, email=u.email, name=u.name, google=bool(u.google_sub))


class MeIn(Strict):
    name: str = Field(min_length=1, max_length=120)


class Bedtime(Strict):
    on: bool = False
    start: str = Field(default="19:30", pattern=r"^\d{2}:\d{2}$")
    end: str = Field(default="06:30", pattern=r"^\d{2}:\d{2}$")


class Emails(Strict):
    """Emails to parents (PAR-07, BDG-06). Wish emails start with the wishes feature (S11)."""

    digest: bool = Field(default=True, description="weekly badge digest, Sunday evening")
    badges: bool = Field(default=False, description="an email when a child earns a badge")
    wishes: bool = Field(default=False, description="an email when a child asks for a wish")


class LibraryCategory(Strict):
    """BLD-13: a group of the family's own lessons, in order."""

    id: str = Field(min_length=26, max_length=26, pattern=r"^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$")
    name: str = Field(min_length=1, max_length=40)
    lessons: list[Annotated[str, Field(max_length=26, pattern=r"^[0-9A-Za-z_-]+$")]] = Field(
        default_factory=list, max_length=500
    )

    _clean = field_validator("name")(lambda v: " ".join(v.split()))


class Library(Strict):
    """BLD-13: how a grown-up organised their lessons. Lesson ids only."""

    categories: list[LibraryCategory] = Field(default_factory=list, max_length=20)
    loose: list[Annotated[str, Field(max_length=26, pattern=r"^[0-9A-Za-z_-]+$")]] = Field(
        default_factory=list, max_length=500, description="lessons without a category, in order"
    )


class FamilySettings(Strict):
    goal: int = Field(default=2, ge=1, le=5, description="lessons a day")
    limit: int = Field(default=20, ge=0, le=180, description="minutes a day; 0 = no limit")
    bedtime: Bedtime = Bedtime()
    voice: bool = True
    voice_rate: float = Field(default=1.0, ge=0.6, le=1.3)
    sound: bool = True
    treasure_cap: bool = Field(
        default=True, description="daily treasure cap on (100 a day by default); off = no cap"
    )
    breaks: Literal[0, 10, 15, 20, 30] = Field(
        default=0, description="stretch break every N minutes of play; 0 = off (PAR-04)"
    )
    captions: bool = Field(default=True, description="show everything the buddy says (ACC-03)")
    calm: Literal["device", "on", "off"] = Field(
        default="device", description="reduced motion: follow the device, or always on/off (ACC-02)"
    )
    emails: Emails = Emails()
    library: Library | None = Field(default=None, description="BLD-13; null keeps what is stored")


class Pin(Strict):
    """PBKDF2-SHA256 of the PIN, computed on the device."""

    salt: str = Field(min_length=16, max_length=64)
    hash: str = Field(min_length=32, max_length=128)
    iterations: int = Field(ge=100_000, le=2_000_000)


class FamilyIn(Strict):
    name: str = Field(min_length=1, max_length=120)
    country: str = Field(min_length=2, max_length=2)
    invite_code: str | None = Field(default=None, max_length=16)

    @field_validator("country")
    @classmethod
    def upper(cls, v: str) -> str:
        if not v.isalpha():
            raise ValueError("country must be an ISO 3166-1 alpha-2 code")
        return v.upper()


class FamilyPatch(Strict):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    country: str | None = Field(default=None, min_length=2, max_length=2)
    settings: FamilySettings | None = None
    pin: Pin | None = None
    clear_pin: bool = False
    updated_at: datetime = Field(description="device time of the edit; last edit wins")


class SignedForm(Strict):
    """ONB-06b: the signed consent form for US families (COPPA). Reviewed by a person."""

    parent_name: str = Field(min_length=3, max_length=120)
    signature: str = Field(min_length=3, max_length=120, description="the parent types their full name")
    relationship: Literal["parent", "guardian"]
    signed_on: date

    @model_validator(mode="after")
    def signature_matches(self):
        norm = lambda v: " ".join(v.lower().split())  # noqa: E731
        if norm(self.signature) != norm(self.parent_name):
            raise ValueError("the signature must be the parent's full name")
        return self


class ConsentIn(Strict):
    policy_version: str = Field(max_length=32)
    scopes: dict[str, bool]
    agreed: Literal[True]
    form: SignedForm | None = None


Picture = Literal["apple", "banana", "cat", "dog", "fish", "star", "sun", "moon", "flower"]


class PictureLock(Strict):
    """FAM-02: hashed on the device (PBKDF2, like the PIN); the hint is the first picture."""

    salt: str = Field(max_length=64)
    hash: str = Field(max_length=128)
    iterations: int = Field(ge=1000, le=1_000_000)
    hint: Picture


ID = r"^[a-z0-9]+(-[a-z0-9]+)*$"


class LessonPlan(Strict):
    """PAR-09/10: ids only (trails, units, lessons); nothing about the child."""

    hidden: list[Annotated[str, Field(max_length=80, pattern=ID)]] = Field(
        default_factory=list, max_length=300
    )
    skipped: list[Annotated[str, Field(max_length=80, pattern=ID)]] = Field(
        default_factory=list, max_length=500
    )
    order: dict[
        Annotated[str, Field(max_length=60, pattern=ID)],
        list[Annotated[str, Field(max_length=60, pattern=ID)]],
    ] = Field(default_factory=dict, max_length=60)


class Room(Strict):
    """RWD-06: what's where in the buddy's treasure room. Ids of things from the shop."""

    spots: dict[
        Annotated[str, Field(pattern=r"^[0-5]$")], Annotated[str, Field(max_length=60, pattern=ID)]
    ] = Field(default_factory=dict, max_length=6)
    wallpaper: Annotated[str, Field(max_length=60, pattern=ID)] | None = None
    floor: Annotated[str, Field(max_length=60, pattern=ID)] | None = None
    # RWD-10: the memory card back and trail decoration in use.
    cards: Annotated[str, Field(max_length=60, pattern=ID)] | None = None
    trail: Annotated[str, Field(max_length=60, pattern=ID)] | None = None


class LearnerIn(Strict):
    name: str = Field(min_length=1, max_length=40)
    birth_year: int | None = Field(default=None, ge=1900, description="null only for an adult (ONB-08)")
    birth_month: int | None = Field(default=None, ge=1, le=12)
    avatar_color: AvatarColor = "leaf"
    buddy: BuddyId | None = None
    outfit: dict[str, str] = Field(default_factory=dict, max_length=6)
    interests: list[str] = Field(default_factory=list, max_length=12)
    placement: dict[str, str] = Field(default_factory=dict, max_length=10)
    difficulty: Difficulty = "auto"
    levels: dict[str, Difficulty] = Field(
        default_factory=dict, max_length=12, description="per-subject level lock (ADP-02)"
    )
    bands: dict[Annotated[str, Field(max_length=60, pattern=ID)], Band] = Field(
        default_factory=dict, max_length=12, description="per-subject band (ADP-06); others use the age band"
    )
    wish: str | None = Field(default=None, max_length=32, description="shop item the learner is saving for")
    removing_at: datetime | None = Field(
        default=None, description="removal asked for (FAM-03); null undoes it"
    )
    picture_lock: PictureLock | None = None
    buddy_mode: Literal["quiet"] | None = Field(default=None, description="BUD-10: quiet buddy")
    room: Room = Field(default_factory=lambda: Room(), description="RWD-06 treasure room layout")
    lesson_plan: LessonPlan = Field(default_factory=LessonPlan)
    updated_at: datetime

    @field_validator("name")
    @classmethod
    def first_name_only(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("name is required")
        return v

    @field_validator("buddy", mode="before")
    @classmethod
    def renamed_buddy(cls, v):
        """Juma the elephant is now Jumbo (Sprint 9); apps from before the rename still send 'juma'."""
        return "jumbo" if v == "juma" else v

    @field_validator("birth_year")
    @classmethod
    def not_future(cls, v: int | None) -> int | None:
        if v is not None and v > datetime.now(UTC).year:
            raise ValueError("birth year is in the future")
        return v

    @model_validator(mode="after")
    def birth_both_or_neither(self):
        """A child has a birth month and year; an adult (ONB-08) may give neither, never just one."""
        if (self.birth_year is None) != (self.birth_month is None):
            raise ValueError("give both birth month and year, or neither for an adult")
        return self


class InviteIn(Strict):
    email: EmailStr
    role: Literal["parent", "viewer"] = Field(description="parent: equal access; viewer: view progress only")


class EventIn(Strict):
    id: str = Field(min_length=26, max_length=26)
    type: EventType
    learnerId: str = Field(min_length=26, max_length=26)  # noqa: N815 - matches the JS event shape
    at: datetime
    data: dict = Field(default_factory=dict)


class EventsIn(Strict):
    family_id: str
    events: list[EventIn] = Field(max_length=500)


MediaKind = Literal["photo", "voice"]
Template = Literal["learn", "sort", "puzzle", "order", "count", "spell", "quiz"]
ULID_RE = r"^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$"


def _ulid(**kw):
    return Field(min_length=26, max_length=26, pattern=ULID_RE, **kw)


def _one_line(v: str | None) -> str | None:
    return " ".join(v.split()) if v is not None else None


class MediaIn(Strict):
    id: str = _ulid()
    kind: MediaKind
    content_type: str = Field(max_length=64)
    bytes: int = Field(gt=0)


TRACE_SHAPES = (
    "star",
    "heart",
    "kite",
    "house",
    "fish",
    "moon",
    "sun",
    "flower",
    "circle",
    "square",
    "triangle",
    "diamond",
)
Coord = Annotated[float, Field(ge=0, le=100)]


class CardTrace(Strict):
    """BLD-17: something to trace on a card. Only points, never a picture."""

    strokes: (
        list[
            Annotated[
                list[Annotated[list[Coord], Field(min_length=2, max_length=2)]],
                Field(min_length=2, max_length=400),
            ]
        ]
        | None
    ) = Field(default=None, min_length=1, max_length=8)
    shape: Literal[TRACE_SHAPES] | None = None
    text: str | None = Field(default=None, min_length=1, max_length=12, pattern=r"^[A-Za-z ]+$")

    @model_validator(mode="after")
    def _one(self):
        if sum(v is not None for v in (self.strokes, self.shape, self.text)) != 1:
            raise ValueError("a trace is a drawing, a shape or a word")
        return self


class CardIn(Strict):
    """One card. Free text from a grown-up's screen, kept short and on one line."""

    id: str = Field(min_length=1, max_length=26, pattern=r"^[0-9A-Za-z_-]+$")
    label: str = Field(min_length=1, max_length=40)
    emoji: str | None = Field(default=None, max_length=16)
    photo: str | None = _ulid(default=None)
    voice: str | None = _ulid(default=None)
    group: str | None = Field(default=None, max_length=24)
    fact: str | None = Field(default=None, max_length=120)
    number: int | None = Field(default=None, ge=0, le=20, description="how many, for counting (BLD-03)")
    trace: CardTrace | None = None

    _clean = field_validator("label", "group", "fact")(lambda v: _one_line(v))


class QuizQuestion(Strict):
    """BLD-05: a grown-up's question; its answers are cards of the same lesson."""

    id: str = Field(min_length=1, max_length=26, pattern=r"^[0-9A-Za-z_-]+$")
    q: str = Field(min_length=1, max_length=80)
    answers: list[Annotated[str, Field(max_length=26)]] = Field(min_length=2, max_length=4)
    right: str = Field(max_length=26)

    _clean = field_validator("q")(lambda v: _one_line(v))

    @model_validator(mode="after")
    def _right_is_an_answer(self):
        if self.right not in self.answers or len(set(self.answers)) != len(self.answers):
            raise ValueError("the right answer must be one of the answers, each given once")
        return self


class LessonOptions(Strict):
    """A grown-up's settings for a custom lesson (BLD-06)."""

    band: Literal["seedling", "sprout", "explorer", "voyager", "trailblazer"] | None = None
    activities: int | None = Field(default=None, ge=3, le=8)
    hints: Literal["full", "light", "none"] | None = None
    games: list[Literal["memory", "jigsaw"]] | None = Field(default=None, max_length=2)
    quiz: list[QuizQuestion] | None = Field(default=None, max_length=10)


class CustomLessonIn(Strict):
    title: str = Field(min_length=1, max_length=60)
    template: Template = "learn"
    question: str | None = Field(default=None, max_length=80)
    puzzle_card: str | None = Field(default=None, max_length=26)
    cards: list[CardIn] = Field(min_length=1, max_length=12)
    assigned: list[str] = Field(default_factory=list, max_length=6)
    version: int = Field(default=1, ge=1)
    options: LessonOptions = LessonOptions()
    updated_at: datetime

    _clean = field_validator("title", "question")(lambda v: _one_line(v))

    @model_validator(mode="after")
    def _quiz_uses_its_cards(self):
        ids = {c.id for c in self.cards}
        if any(a not in ids for x in self.options.quiz or [] for a in x.answers):
            raise ValueError("quiz answers must be cards of this lesson")
        return self


BadgeShape = Literal["circle", "square", "diamond", "arch"]
BadgeColour = Literal["blue", "green", "pink", "yellow", "orange"]
BadgeIcon = Literal[
    "star", "plant", "heart", "trophy", "book", "sparkle", "rocket", "broom", "music", "paw", "sun", "smile"
]
CountMetric = Literal["stars", "lessons", "perfect-lessons", "goal-days", "mastered-items"]
BADGE_TREASURE_MAX = 50  # BST-03, same as packages/domain customBadges.js


class ManualRule(Strict):
    type: Literal["manual"]


class LessonRule(Strict):
    """Finish a custom lesson, or master every card in it."""

    type: Literal["lesson", "mastery"]
    lesson: str = Field(min_length=26, max_length=26)


class CountRule(Strict):
    type: Literal["count"]
    metric: CountMetric
    n: int = Field(ge=1, le=1000)


class StreakRule(Strict):
    type: Literal["streak"]
    days: int = Field(ge=1, le=7)


class AssignmentRule(Strict):
    type: Literal["assignment"]


Condition = Annotated[LessonRule | CountRule | StreakRule | AssignmentRule, Field(discriminator="type")]


class ComboRule(Strict):
    """BST-02: up to 3 conditions with AND/OR. Manual awards and combinations can't be inside."""

    type: Literal["combo"]
    op: Literal["and", "or"]
    all: list[Condition] = Field(min_length=2, max_length=3)


BadgeRule = Annotated[
    ManualRule | LessonRule | CountRule | StreakRule | AssignmentRule | ComboRule, Field(discriminator="type")
]


class BadgeIn(Strict):
    name: str = Field(min_length=1, max_length=40)
    shape: BadgeShape = "circle"
    colour: BadgeColour = "blue"
    icon: BadgeIcon = "star"
    photo: str | None = Field(default=None, min_length=26, max_length=26)
    note: str | None = Field(default=None, max_length=120)
    voice: str | None = Field(default=None, min_length=26, max_length=26)
    rule: BadgeRule
    treasures: int = Field(
        default=0, ge=0, le=BADGE_TREASURE_MAX, description="capped so the shop economy stays fair"
    )
    reward: str | None = Field(default=None, max_length=80)
    audience: list[str] | Literal["class"] = Field(description='learner or student ids, or "class"')
    updated_at: datetime

    _clean = field_validator("name", "note", "reward")(lambda v: _one_line(v))

    @field_validator("audience")
    @classmethod
    def some(cls, v):
        if isinstance(v, list) and not 1 <= len(v) <= 60:
            raise ValueError("choose who can earn it")
        return v


class WishIn(Strict):
    learner_id: str = Field(min_length=26, max_length=26)
    title: str = Field(min_length=1, max_length=60)
    price: int = Field(ge=1, le=1000)
    emoji: str | None = Field(default=None, max_length=8)
    updated_at: datetime

    _clean = field_validator("title")(lambda v: _one_line(v))


class CustomTrailIn(Strict):
    """BLD-11: a custom trail. Lessons are ids from the same family (they may still be on their
    way from another device, so they aren't looked up)."""

    title: str = Field(min_length=1, max_length=40)
    lessons: list[str] = Field(min_length=2, max_length=6)
    checkpoint: Literal["jigsaw", "memory", "none"] = "jigsaw"
    assigned: list[str] = Field(min_length=1, max_length=20)
    updated_at: datetime

    _clean = field_validator("title")(lambda v: _one_line(v))

    @field_validator("lessons", "assigned")
    @classmethod
    def _ids(cls, v: list[str]) -> list[str]:
        if any(not is_ulid(x) for x in v) or len(set(v)) != len(v):
            raise ValueError("ULIDs, once each")
        return v


class AwardIn(Strict):
    student_ids: list[str] = Field(min_length=1, max_length=60)


class CodeIn(Strict):
    code: str = Field(min_length=4, max_length=16)


class FeedbackIn(Strict):
    kind: Literal["idea", "problem", "praise"]
    message: str = Field(min_length=3, max_length=1000)
    screen: str = Field(default="", max_length=80, pattern=r"^[a-z0-9/_\-\[\]]*$")
    version: str = Field(default="", max_length=32)


class ErrorIn(Strict):
    source: Literal["web"] = "web"
    release: str = Field(default="", max_length=32)
    screen: str = Field(default="", max_length=80)
    message: str = Field(min_length=1, max_length=2000)
    stack: str = Field(default="", max_length=8000)


class TokenIn(Strict):
    token: str = Field(min_length=10, max_length=128)


class SoundIn(Strict):
    media_id: str | None = _ulid(default=None)


class SupportIn(Strict):
    topic: Literal["start", "lessons", "rewards", "privacy", "billing", "offline", "other"] = "other"
    subject: str = Field(min_length=3, max_length=120)
    message: str = Field(min_length=10, max_length=4000)
    diagnostics: dict[str, str | int | list[str]] | None = Field(default=None, max_length=12)


ClassBand = Literal["seedling", "sprout", "explorer", "voyager"]
Scope = Literal["class", "all"]


class TeacherIn(Strict):
    school_name: str = Field(min_length=2, max_length=120)
    join_school: str | None = Field(default=None, description="an offered school id to join instead")
    separate: bool = Field(default=False, description="decline the offer: a school of my own")


class ClassIn(Strict):
    name: str = Field(min_length=1, max_length=60)
    year_group: str = Field(default="", max_length=30)
    band: ClassBand

    _clean = field_validator("name", "year_group")(lambda v: " ".join(v.split()))


class StudentIn(Strict):
    first_name: str = Field(min_length=1, max_length=40)
    initial: str | None = Field(default=None, min_length=1, max_length=1, pattern=r"^[A-Za-z]$")

    @field_validator("first_name")
    @classmethod
    def first_name_only(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v or " " in v:
            raise ValueError("first name only")
        return v

    @field_validator("initial")
    @classmethod
    def upper(cls, v):
        return v.upper() if v else v


class StudentsIn(Strict):
    students: list[StudentIn] = Field(min_length=1, max_length=40)


class StudentPatch(Strict):
    first_name: str | None = Field(default=None, min_length=1, max_length=40)
    initial: str | None = Field(default=None, max_length=1)
    new_pictures: bool = False
    help: Literal[False] | None = Field(
        default=None, description="false: the teacher answered 'Ask my teacher'"
    )


class SchoolConsentIn(Strict):
    name: str = Field(min_length=3, max_length=120)
    role: str = Field(min_length=2, max_length=60, description="e.g. head teacher, class teacher")
    agreed: Literal[True]


class LinkIn(Strict):
    code: str = Field(min_length=6, max_length=12)
    student_id: str = Field(min_length=26, max_length=26)
    learner_id: str = Field(min_length=26, max_length=26)
    scope: Scope = "class"


class ScopeIn(Strict):
    scope: Scope


class ClassEventsIn(Strict):
    events: list[EventIn] = Field(max_length=500)


# --- Sprint 10: groups, assignments, classroom devices ---------------------------------------


class GroupIn(Strict):
    """CLS-07: a group within a class."""

    name: str = Field(min_length=1, max_length=30)
    student_ids: list[str] = Field(default_factory=list, max_length=60)

    _clean = field_validator("name")(lambda v: " ".join(v.split()))


class GroupPatch(Strict):
    name: str | None = Field(default=None, min_length=1, max_length=30)
    student_ids: list[str] | None = Field(default=None, max_length=60)

    _clean = field_validator("name")(lambda v: v if v is None else " ".join(v.split()))


class TargetIn(Strict):
    type: Literal["class", "group", "students"]
    group_id: str | None = Field(default=None, max_length=26)
    student_ids: list[str] | None = Field(default=None, max_length=60)

    @model_validator(mode="after")
    def _complete(self):
        if self.type == "group" and not self.group_id:
            raise ValueError("pick a group")
        if self.type == "students" and not self.student_ids:
            raise ValueError("pick at least one child")
        if self.type != "group":
            self.group_id = None
        if self.type != "students":
            self.student_ids = None
        return self


class AssignmentIn(Strict):
    """ASN-01: a built-in unit or one of the teacher's own lessons, for the class, a group or
    chosen children, with an optional due date."""

    kind: Literal["unit", "custom"]
    unit_id: str | None = Field(default=None, max_length=80, pattern=r"^[a-z0-9][a-z0-9-]*$")
    title: str | None = Field(default=None, min_length=1, max_length=80, description="the unit's title")
    lesson_id: str | None = Field(default=None, max_length=26)
    target: TargetIn
    due_on: date | None = None

    @model_validator(mode="after")
    def _what(self):
        if self.kind == "unit" and not (self.unit_id and self.title):
            raise ValueError("pick a unit")
        if self.kind == "custom" and not self.lesson_id:
            raise ValueError("pick a lesson")
        return self


class DeviceIn(Strict):
    """CRM-01: this device becomes a classroom device. The id is made on the device."""

    id: str = Field(min_length=26, max_length=26)
    label: str = Field(min_length=1, max_length=60)


# --- Sharing and moderation (SHR-01…05, SAF-08, MOD-01…03) ------------------------------

ShareKind = Literal["lesson", "trail", "badges"]
ReportReason = Literal["child-photo", "personal-details", "unkind", "not-for-children", "other"]
SHARE_MAX_ITEMS = 6  # packages/domain shares.js


class ScanIn(Strict):
    """SAF-08: the device's image check (open models run in the browser, nothing sent away)."""

    flagged: bool
    reason: Literal["nudity"] | None = None
    scores: dict[str, float] = Field(default_factory=dict, max_length=8)
    model: str = Field(default="", max_length=40)


class MediaCompleteIn(Strict):
    scan: ScanIn | None = None


class ChecklistIn(Strict):
    """SHR-03: what the sender confirmed before the code is made."""

    no_names: bool
    faces_checked: bool = Field(description="the face check ran over every photo")
    not_child: list[str] = Field(
        default_factory=list, max_length=80, description="photos with a face: not a child"
    )
    removed: list[str] = Field(
        default_factory=list, max_length=80, description="photos left out of the share"
    )


class ShareIn(Strict):
    kind: ShareKind
    ids: list[str] = Field(min_length=1, max_length=SHARE_MAX_ITEMS, description="lesson or badge ids")
    title: str | None = Field(default=None, max_length=60)
    voice: bool = Field(default=False, description="include the grown-up's voice recordings")
    checklist: ChecklistIn

    _clean = field_validator("title")(lambda v: _one_line(v))


class ImportIn(Strict):
    family_id: str | None = Field(default=None, min_length=26, max_length=26)
    class_id: str | None = Field(default=None, min_length=26, max_length=26)

    @model_validator(mode="after")
    def one(self):
        if (self.family_id is None) == (self.class_id is None):
            raise ValueError("import into a family or a class")
        return self


class ReportIn(Strict):
    family_id: str = Field(min_length=26, max_length=26)
    reason: ReportReason
    note: str | None = Field(default=None, max_length=200)

    _clean = field_validator("note")(lambda v: _one_line(v))


class ModActionIn(Strict):
    action: Literal[
        "approve",
        "keep",
        "hide_image",
        "restore_image",
        "suspend_share",
        "restore_share",
        "warn_creator",
        "suspend_creator",
        "dismiss",
    ]
    media_id: str | None = Field(default=None, min_length=26, max_length=26)
    reason: str = Field(min_length=3, max_length=300)

    _clean = field_validator("reason")(lambda v: _one_line(v))


# --- Content admin (CMS-01…04) -----------------------------------------------------------

StaffRole = Literal["admin", "editor", "reviewer", "moderator"]


class StaffIn(Strict):
    email: EmailStr
    role: StaffRole
    name: str | None = Field(default=None, max_length=120)

    _clean = field_validator("name")(lambda v: _one_line(v))


class StaffPatch(Strict):
    role: StaffRole


class ContentImportIn(Strict):
    """The content files bundled in the web app, sent once by an admin to seed version 1."""

    catalogue: dict
    units: list[dict] = Field(max_length=1000)
    assets: dict[str, dict] = Field(default_factory=dict)
    badges: list[dict] | None = Field(default=None, max_length=500)


class CheckIn(Strict):
    """CMS-14: the owner's check of one unit. to-review clears it."""

    state: Literal["to-review", "ok", "changes"]
    note: str | None = Field(default=None, max_length=500)


class UnitSaveIn(Strict):
    unit: dict
    assets: dict | None = None


class PublishIn(Strict):
    note: str = Field(min_length=3, max_length=300)
    # An admin with no second reviewer publishes their own changes; the log marks it.
    alone: bool = False

    _clean = field_validator("note")(lambda v: _one_line(v))


class HoldIn(Strict):
    """CMS-17: hold a change back from the next release (held) or put it back in."""

    group: str = Field(min_length=3, max_length=80)
    held: bool


class SubmitIn(Strict):
    """CMS-06: an editor sends the draft for review, saying what changed."""

    note: str = Field(min_length=3, max_length=300)

    _clean = field_validator("note")(lambda v: _one_line(v))


class ReviewIn(Strict):
    approve: bool
    comment: str | None = Field(default=None, max_length=500)

    _clean = field_validator("comment")(lambda v: _one_line(v) if v else v)


class RollbackIn(Strict):
    """CMS-07: publish an earlier version's content again."""

    version: int = Field(ge=1)
    note: str = Field(min_length=3, max_length=300)

    _clean = field_validator("note")(lambda v: _one_line(v))


MEDIA_ID = r"^[0-9A-HJKMNP-TV-Z]{26}$"


class NewUnitIn(Strict):
    title: str = Field(min_length=1, max_length=60)
    band: Literal["seedling", "sprout", "explorer", "voyager", "trailblazer"]
    copy_from: str | None = Field(default=None, max_length=60, description="an existing unit to start from")

    _clean = field_validator("title")(lambda v: _one_line(v))


class TrailIn(Strict):
    """CMS-05: a new trail with its uploaded island art and its first unit."""

    name: str = Field(min_length=1, max_length=40)
    place: str = Field(min_length=1, max_length=40)
    art: str = Field(pattern=MEDIA_ID)
    unit: NewUnitIn

    _clean = field_validator("name", "place")(lambda v: _one_line(v))


class TrailPatch(Strict):
    name: str | None = Field(default=None, min_length=1, max_length=40)
    place: str | None = Field(default=None, min_length=1, max_length=40)
    art: str | None = Field(default=None, pattern=MEDIA_ID)
    archived: bool | None = None


class OrderIn(Strict):
    """CMS-05: the map's trail order, and optionally one trail's unit order."""

    subjects: list[str] = Field(min_length=1, max_length=100)
    units: dict[str, list[str]] = Field(default_factory=dict)


class BadgeSaveIn(Strict):
    badge: dict


class ContentAssetIn(Strict):
    id: str = _ulid()
    content_type: str = Field(max_length=64)
    bytes: int = Field(gt=0)
    label: str | None = Field(default=None, max_length=80)


class VoiceUploadIn(Strict):
    """CMS-10: start uploading a recording (already re-encoded to WAV on the staff device)."""

    id: str = _ulid()
    bytes: int = Field(gt=0, le=2_000_000)
    label: str | None = Field(default=None, max_length=80)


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


class UploadDoneIn(Strict):
    """CMS-11: a recording for a line, or a short sound effect (stricter checks)."""

    kind: Literal["voice", "sound"] = "voice"


class BrandSetIn(Strict):
    """CMS-16: a brand slot's picture (an uploaded content picture); no asset puts the built-in
    one back."""

    slot: str = Field(min_length=1, max_length=40)
    asset: str | None = None


class SoundSetIn(Strict):
    """CMS-11: a slot's sound; no asset puts the built-in sound back."""

    slot: Literal[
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
    ]
    asset: str | None = Field(default=None, max_length=40)


class VoiceSetIn(Strict):
    """CMS-10: put a recording on a line for one buddy, or take it off (asset None)."""

    line: str = Field(
        max_length=160, pattern=r"^(buddy(\.(zip|tumi|jumbo|kiki))?|word|fact|clue|screen)/[A-Za-z0-9._\-/]+$"
    )
    buddy: Literal["zip", "tumi", "jumbo", "kiki"]
    asset: str | None = Field(default=None, max_length=40)
    hash: str | None = Field(default=None, max_length=16, pattern=r"^[0-9a-z]+$")
    seconds: float | None = Field(default=None, gt=0, le=30)


class AssetDecisionIn(Strict):
    approve: bool
    reason: str | None = Field(default=None, max_length=300)


# ---------- plans and prices (PAY-01) ----------

Money = Annotated[int, Field(ge=1, le=100_000_000_000)]
Currency = Literal["KES", "UGX", "TZS", "RWF", "NGN", "ZAR", "USD", "GBP", "EUR"]


class PriceIn(Strict):
    """In the currency's smallest unit; null when the plan isn't sold that way."""

    currency: Currency
    month: Money | None = None
    year: Money | None = None


class PlanIn(Strict):
    audience: Literal["family", "classroom"]
    name: str = Field(min_length=1, max_length=30)
    blurb: str = Field(default="", max_length=120)
    free: bool = False
    prices: list[PriceIn] = Field(default_factory=list, max_length=9)
    trial_days: int = Field(default=0, ge=0, le=60)
    limits: dict[Annotated[str, Field(max_length=12)], int | None] = Field(default_factory=dict, max_length=6)
    features: list[Annotated[str, Field(min_length=1, max_length=80)]] = Field(
        default_factory=list, max_length=10
    )

    _clean = field_validator("name", "blurb")(lambda v: _one_line(v))


class PlanStatusIn(Strict):
    status: Literal["live", "archived"]


class PlanOrderIn(Strict):
    ids: list[Annotated[str, Field(max_length=32)]] = Field(max_length=100)


class DiscountIn(Strict):
    name: str = Field(min_length=1, max_length=60)
    code: str | None = Field(default=None, pattern=r"^[A-Z0-9-]{3,20}$")
    kind: Literal["percent", "amount"]
    value: Money
    currency: Currency | None = None
    plans: list[Annotated[str, Field(max_length=32)]] = Field(default_factory=list, max_length=50)
    period: Literal["any", "month", "year"] = "any"
    starts_on: date | None = None
    ends_on: date | None = None
    active: bool = True

    _clean = field_validator("name")(lambda v: _one_line(v))
