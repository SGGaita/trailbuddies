"""First tables (Sprint 0). Ids are ULIDs (26 chars) so records created offline on a device
never collide (development plan §4.3). Children never have accounts: they are learner
profiles owned by a family (concept report §4.2)."""

from datetime import date, datetime

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base, Timestamped, utcnow

ULID = String(26)


class User(Timestamped, Base):
    """A grown-up account: parent, carer or teacher."""

    __tablename__ = "users"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    google_sub: Mapped[str | None] = mapped_column(
        String(64), unique=True, nullable=True, doc="Google account id once linked (ONB-03)"
    )
    share_banned_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, doc="MOD-02: suspended from sharing by the safety team"
    )


class Family(Timestamped, Base):
    __tablename__ = "families"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    country: Mapped[str] = mapped_column(
        String(2), doc="ISO 3166-1 alpha-2; sets privacy rules and 'my seasons'"
    )
    plan: Mapped[str] = mapped_column(String(32), default="free")
    settings: Mapped[dict] = mapped_column(
        JSON,
        default=dict,
        doc="goal, limit, bedtime, voice, voice_rate, sound, library: schemas.FamilySettings",
    )
    pin: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
        doc="Parent-gate PIN as {salt, hash, iterations}, PBKDF2-SHA256 computed on the device. "
        "The PIN itself never reaches the server.",
    )
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    cohorts: Mapped[list] = mapped_column(
        JSON, default=list, server_default="[]", doc="feature-flag groups, e.g. ['beta'] (OPS-06)"
    )
    active_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        server_default=func.now(),
        doc="last time a grown-up opened the app (SAF-05 inactivity rule)",
    )
    retention_notice: Mapped[str | None] = mapped_column(
        String(8), nullable=True, doc="inactivity warning already sent: first (23 months) or final"
    )
    sounds: Mapped[dict] = mapped_column(
        JSON,
        default=dict,
        server_default="{}",
        doc="a grown-up's letter-sound recordings, sound id -> voice media id (LES-19)",
    )
    badge_mail_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, doc="last 'new badge' email (PAR-07), at most hourly"
    )
    digest_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, doc="last weekly badge digest (BDG-06)"
    )
    members: Mapped[list["FamilyMember"]] = relationship(
        back_populates="family", cascade="all, delete-orphan"
    )
    learners: Mapped[list["Learner"]] = relationship(back_populates="family", cascade="all, delete-orphan")


class FamilyMember(Base):
    """Links a grown-up to a family with a role: owner, parent, carer or viewer."""

    __tablename__ = "family_members"
    __table_args__ = (UniqueConstraint("family_id", "user_id"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(16))
    family: Mapped[Family] = relationship(back_populates="members")


class Learner(Timestamped, Base):
    """A learner profile. Only a first name or nickname and birth month/year are stored."""

    __tablename__ = "learners"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(40))
    # ONB-08: null for an adult added with "Add me too" who skipped the birth date.
    birth_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    birth_month: Mapped[int | None] = mapped_column(Integer, nullable=True)
    avatar_color: Mapped[str] = mapped_column(String(16), default="leaf")
    buddy: Mapped[str | None] = mapped_column(String(16), nullable=True)
    outfit: Mapped[dict] = mapped_column(JSON, default=dict)
    interests: Mapped[list] = mapped_column(JSON, default=list, doc="subject or topic ids, e.g. ['animals']")
    placement: Mapped[dict] = mapped_column(
        JSON,
        default=dict,
        doc="starting unit per subject from the placement quiz, e.g. {'numbers': 'counting-6-10'}",
    )
    difficulty: Mapped[str] = mapped_column(String(8), default="auto")
    levels: Mapped[dict] = mapped_column(
        JSON, default=dict, doc="per-subject level lock (ADP-02), e.g. {'numbers': '1'}"
    )
    bands: Mapped[dict] = mapped_column(
        JSON,
        default=dict,
        server_default="{}",
        doc="per-subject band (ADP-06), e.g. {'planets': 'voyager'}; other subjects use the age band",
    )
    lesson_plan: Mapped[dict] = mapped_column(
        JSON,
        default=dict,
        server_default="{}",
        doc="PAR-09/10: hidden trails and units, skipped lessons, unit order for this child",
    )
    wish: Mapped[str | None] = mapped_column(
        String(32), nullable=True, doc="shop item the learner is saving for"
    )
    removing_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, doc="removal asked for; deleted 7 days later (FAM-03)"
    )
    room: Mapped[dict] = mapped_column(
        JSON, default=dict, doc="RWD-06 treasure room: {spots: {spot: thing}, wallpaper, floor, cards, trail}"
    )
    buddy_mode: Mapped[str | None] = mapped_column(
        String(8), nullable=True, doc="BUD-10: 'quiet' keeps the buddy away until asked (teens and adults)"
    )
    picture_lock: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
        doc="optional picture password (FAM-02): {salt, hash, iterations, hint}, hashed on the device",
    )
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    family: Mapped[Family] = relationship(back_populates="learners")


class Consent(Base):
    """Verifiable parental consent: which policy version, which permissions, when."""

    __tablename__ = "consents"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    policy_version: Mapped[str] = mapped_column(String(32))
    scopes: Mapped[dict] = mapped_column(JSON, doc='e.g. {"progress": true, "voice": false, "photos": false}')
    method: Mapped[str] = mapped_column(
        String(32),
        default="checkbox",
        doc="how consent was given: checkbox now; a verified method before a US launch",
    )
    region: Mapped[str | None] = mapped_column(
        String(32), nullable=True, doc="privacy rules the consent was given under (ONB-05)"
    )
    status: Mapped[str] = mapped_column(
        String(12),
        default="approved",
        server_default="approved",
        doc="approved, or pending until a signed US form is reviewed (ONB-06b)",
    )
    evidence: Mapped[dict | None] = mapped_column(
        JSON, nullable=True, doc="signed form: parent's name, typed signature, relationship, date"
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    given_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Session(Base):
    """A signed-in device. The cookie holds a random token; only its SHA-256 is stored."""

    __tablename__ = "sessions"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    device_name: Mapped[str | None] = mapped_column(
        String(60), nullable=True, doc="browser and system only, e.g. 'Chrome on Android' (FAM-08)"
    )


class LoginToken(Base):
    """A single-use magic-link token (hash only), valid for a few minutes."""

    __tablename__ = "login_tokens"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(320), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used: Mapped[bool] = mapped_column(Boolean, default=False)


class Event(Base):
    """Append-only progress events (development plan §4.3). `seq` is the server order and
    the sync cursor; `id` is the device's ULID, so re-sending an event is harmless."""

    __tablename__ = "events"
    seq: Mapped[int] = mapped_column(
        BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True
    )
    id: Mapped[str] = mapped_column(ULID, unique=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"), index=True)
    type: Mapped[str] = mapped_column(String(32))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class EditHistory(Base):
    """The version an edit replaced (or an older edit that lost), kept 30 days (OFF-05)."""

    __tablename__ = "edit_history"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    entity: Mapped[str] = mapped_column(String(16), doc="learner, family, lesson, badge, wish or trail")
    entity_id: Mapped[str] = mapped_column(String(26), index=True)
    data: Mapped[dict] = mapped_column(JSON)
    reason: Mapped[str] = mapped_column(
        String(16), doc="replaced: a newer edit won; lost: this older edit arrived late"
    )
    kept_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class Invite(Base):
    """An email invitation for a second parent (equal access) or a carer (view progress only)."""

    __tablename__ = "invites"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    email: Mapped[str] = mapped_column(String(320))
    role: Mapped[str] = mapped_column(String(16))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    invited_by: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class MediaAsset(Base):
    """A grown-up's photo or voice clip for a custom lesson (BLD-15). The file itself is in
    object storage; this row says whose it is and whether the server has checked it."""

    __tablename__ = "media_assets"
    id: Mapped[str] = mapped_column(ULID, primary_key=True, doc="made on the device, so cards work offline")
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(8), doc="photo or voice")
    content_type: Mapped[str] = mapped_column(String(32))
    bytes: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(
        String(12),
        default="pending",
        doc="pending, ready, rejected, flagged (the image check, SAF-08) or hidden (MOD-02)",
    )
    reject_code: Mapped[str | None] = mapped_column(String(24), nullable=True)
    created_by: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    released_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        index=True,
        doc="no lesson uses it any more; deleted from storage 30 days later (SAF-05)",
    )
    origin_id: Mapped[str | None] = mapped_column(
        ULID, nullable=True, index=True, doc="the shared file this is a copy of (SHR-02)"
    )
    scan: Mapped[dict | None] = mapped_column(JSON, nullable=True, doc="the device's image check (SAF-08)")


class CustomLesson(Base):
    """A lesson a grown-up made in the Lesson Builder (BLD-01..09). Cards keep their ids for
    life so progress survives edits; the lesson's exercises are generated on the device."""

    __tablename__ = "custom_lessons"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(60))
    template: Mapped[str] = mapped_column(String(8))
    question: Mapped[str | None] = mapped_column(String(80), nullable=True)
    puzzle_card: Mapped[str | None] = mapped_column(String(26), nullable=True)
    cards: Mapped[list] = mapped_column(JSON, default=list)
    assigned: Mapped[list] = mapped_column(JSON, default=list, doc="learner ids")
    version: Mapped[int] = mapped_column(Integer, default=1)
    options: Mapped[dict] = mapped_column(
        JSON, default=dict, doc="lesson settings: band, activities, hints, games (BLD-06), quiz (BLD-05)"
    )
    source_share: Mapped[str | None] = mapped_column(
        ULID, nullable=True, doc="imported from this share (SHR-02), so it can be reported (SHR-05)"
    )
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class CustomBadge(Base):
    """Badge Studio (BST-01…06): a badge a grown-up designed, how it's earned, its reward and who
    can earn it. A family badge belongs to a family; a class badge to a class (exactly one of
    the two). Earned badges live in the events with a snapshot of the design, so deleting a
    badge never takes it away from a child (BDG-07)."""

    __tablename__ = "custom_badges"
    __table_args__ = (
        CheckConstraint("(family_id IS NULL) <> (class_id IS NULL)", name="ck_custom_badges_one_owner"),
    )
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    family_id: Mapped[str | None] = mapped_column(
        ForeignKey("families.id", ondelete="CASCADE"), nullable=True, index=True
    )
    class_id: Mapped[str | None] = mapped_column(
        ForeignKey("classes.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(40))
    design: Mapped[dict] = mapped_column(JSON, default=dict, doc="shape, colour, icon, photo (media id)")
    note: Mapped[str | None] = mapped_column(String(120), nullable=True, doc="the buddy reads it out")
    voice: Mapped[str | None] = mapped_column(String(26), nullable=True, doc="grown-up's recorded message")
    rule: Mapped[dict] = mapped_column(JSON, default=dict)
    treasures: Mapped[int] = mapped_column(Integer, default=0)
    reward: Mapped[str | None] = mapped_column(String(80), nullable=True, doc="real-world reward (BST-04)")
    audience: Mapped[list | str] = mapped_column(JSON, default=list, doc='learner/student ids, or "class"')
    source_share: Mapped[str | None] = mapped_column(ULID, nullable=True, doc="imported from this share")
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class CustomTrail(Base):
    """BLD-11: family lessons chained into a mini-trail with a checkpoint game and a trophy.
    Children walk it in order on Family Island; where they are comes from their events."""

    __tablename__ = "custom_trails"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(40))
    lessons: Mapped[list] = mapped_column(JSON, default=list, doc="custom lesson ids, in order")
    checkpoint: Mapped[str] = mapped_column(String(8), default="jigsaw", doc="jigsaw, memory or none")
    assigned: Mapped[list] = mapped_column(JSON, default=list, doc="learner ids")
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Wish(Base):
    """BST-07: a real-world reward a grown-up set up for one child, priced in treasures. Whether
    it's been asked for, approved or delivered comes from the child's events."""

    __tablename__ = "wishes"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(60))
    price: Mapped[int] = mapped_column(Integer)
    emoji: Mapped[str | None] = mapped_column(String(8), nullable=True)
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class FamilyDeletion(Base):
    """SAF-04: a request to delete the whole family. Confirmed from a link sent by email, then
    kept for a 7-day undo window before everything is deleted."""

    __tablename__ = "family_deletions"
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), primary_key=True)
    requested_by: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    token_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    purge_after: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)


class DataExport(Base):
    """SAF-03: a ZIP of everything held about a family, downloadable for 7 days."""

    __tablename__ = "data_exports"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    requested_by: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    status: Mapped[str] = mapped_column(String(12), default="ready", doc="ready or failed")
    bytes: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class FeatureFlag(Base):
    """OPS-06: a feature that ships dark and is turned on for everyone, some cohorts or some families."""

    __tablename__ = "feature_flags"
    key: Mapped[str] = mapped_column(String(48), primary_key=True)
    description: Mapped[str] = mapped_column(String(200), default="")
    everyone: Mapped[bool] = mapped_column(Boolean, default=False)
    cohorts: Mapped[list] = mapped_column(JSON, default=list)
    families: Mapped[list] = mapped_column(JSON, default=list)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class BetaCode(Base):
    """An invite code for the closed beta. Using it puts the family in the code's cohort."""

    __tablename__ = "beta_codes"
    code: Mapped[str] = mapped_column(String(16), primary_key=True)
    cohort: Mapped[str] = mapped_column(String(32), default="beta")
    max_uses: Mapped[int] = mapped_column(Integer, default=1)
    uses: Mapped[int] = mapped_column(Integer, default=0)
    note: Mapped[str] = mapped_column(String(120), default="", doc="who it was for; no child data")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Feedback(Base):
    """Feedback from a grown-up (beta). Children's names are replaced before it is stored."""

    __tablename__ = "feedback"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(12), doc="idea, problem or praise")
    message: Mapped[str] = mapped_column(Text)
    screen: Mapped[str] = mapped_column(String(80), default="")
    version: Mapped[str] = mapped_column(String(32), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class ErrorReport(Base):
    """SAF-07 option 2: our own error log, instead of Sentry. Scrubbed, kept 30 days."""

    __tablename__ = "error_reports"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source: Mapped[str] = mapped_column(String(8), doc="web or api")
    release: Mapped[str] = mapped_column(String(32), default="")
    screen: Mapped[str] = mapped_column(String(80), default="")
    message: Mapped[str] = mapped_column(String(500))
    stack: Mapped[str] = mapped_column(Text, default="")
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class SupportTicket(Base):
    """HLP-02: a message to support from a grown-up. Diagnostics carry no child data."""

    __tablename__ = "support_tickets"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ref: Mapped[str] = mapped_column(String(12), unique=True, doc="shown to the grown-up, e.g. TB-4F7K2")
    family_id: Mapped[str | None] = mapped_column(
        ForeignKey("families.id", ondelete="CASCADE"), nullable=True, index=True
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    topic: Mapped[str] = mapped_column(String(16))
    subject: Mapped[str] = mapped_column(String(120))
    message: Mapped[str] = mapped_column(Text)
    diagnostics: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(12), default="open", server_default="open")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class WeeklyMetric(Base):
    """OPS-07: product numbers for one week (Monday to Sunday), aggregates only."""

    __tablename__ = "weekly_metrics"
    week_start: Mapped[date] = mapped_column(Date, primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class School(Base):
    """A school (ONB-13). Made by its first teacher; later teachers with the same email domain
    are offered to join. Licences arrive with payments (S22)."""

    __tablename__ = "schools"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    domain: Mapped[str | None] = mapped_column(String(120), unique=True, nullable=True, index=True)
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    # CLS-06: the school authorises use for pupils whose parents haven't signed up.
    consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    consent_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    consent_evidence: Mapped[dict | None] = mapped_column(
        JSON, nullable=True, doc="who agreed for the school: name, role, terms version"
    )


class Teacher(Base):
    """A grown-up who teaches (ONB-13). The same sign-in can also belong to a family."""

    __tablename__ = "teachers"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    school_id: Mapped[str | None] = mapped_column(
        ForeignKey("schools.id", ondelete="SET NULL"), nullable=True, index=True
    )
    tips: Mapped[dict] = mapped_column(
        JSON, default=dict, server_default="{}", doc="first-week checklist progress (HLP-03)"
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class SchoolClass(Base):
    """A class (CLS-01) with a join code parents use to link their child."""

    __tablename__ = "classes"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    school_id: Mapped[str | None] = mapped_column(
        ForeignKey("schools.id", ondelete="SET NULL"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(60))
    year_group: Mapped[str] = mapped_column(String(30), default="")
    band: Mapped[str] = mapped_column(String(12))
    join_code: Mapped[str] = mapped_column(String(6), unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ClassStudent(Base):
    """A child on a class roster (CLS-02). First name and an initial only: no birth date, no
    surname. Linked to a family's learner when a parent joins with the class code (CLS-04)."""

    __tablename__ = "class_students"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    class_id: Mapped[str] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), index=True)
    first_name: Mapped[str] = mapped_column(String(40))
    initial: Mapped[str | None] = mapped_column(String(1), nullable=True)
    avatar_color: Mapped[str] = mapped_column(String(16), default="leaf")
    pictures: Mapped[list] = mapped_column(
        JSON, default=list, doc="the child's 3-picture password for class play; the teacher can see it"
    )
    learner_id: Mapped[str | None] = mapped_column(
        ForeignKey("learners.id", ondelete="SET NULL"), nullable=True, index=True
    )
    scope: Mapped[str] = mapped_column(
        String(8), default="class", server_default="class", doc="class or all (CLS-05)"
    )
    linked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    linked_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    help_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, doc="CRM-02: tapped 'Ask my teacher' on a class tablet"
    )


class ClassEvent(Base):
    """Progress from class play, kept apart from the family's (the parent chose separate
    histories). Same shape as Event so the app's sync code works for both."""

    __tablename__ = "class_events"
    seq: Mapped[int] = mapped_column(
        BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True
    )
    id: Mapped[str] = mapped_column(ULID, unique=True)
    class_id: Mapped[str] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), index=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("class_students.id", ondelete="CASCADE"), index=True)
    type: Mapped[str] = mapped_column(String(32))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ClassGroup(Base):
    """A group within a class, like 'Readers' or 'Starters' (CLS-07), for assigning work."""

    __tablename__ = "class_groups"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    class_id: Mapped[str] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(30))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ClassGroupMember(Base):
    __tablename__ = "class_group_members"
    group_id: Mapped[str] = mapped_column(ForeignKey("class_groups.id", ondelete="CASCADE"), primary_key=True)
    student_id: Mapped[str] = mapped_column(
        ForeignKey("class_students.id", ondelete="CASCADE"), primary_key=True, index=True
    )


class Assignment(Base):
    """Work a teacher set (ASN-01): a built-in unit or a copy of one of their own Lesson Builder
    lessons, for the class, a group or chosen children, with an optional due date. Removing it
    hides it everywhere; the children's answers stay in their histories."""

    __tablename__ = "assignments"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    class_id: Mapped[str] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(8), doc="unit or custom")
    unit_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    lesson: Mapped[dict | None] = mapped_column(
        JSON, nullable=True, doc="custom: a copy of the teacher's lesson when it was assigned"
    )
    lesson_family_id: Mapped[str | None] = mapped_column(
        ForeignKey("families.id", ondelete="SET NULL"), nullable=True, doc="whose photos and clips it uses"
    )
    title: Mapped[str] = mapped_column(String(80))
    target: Mapped[dict] = mapped_column(JSON, default=dict, doc="{type: class|group|students, ...}")
    due_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    removed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ClassroomDevice(Base):
    """A shared tablet or lab computer set to a class (CRM-01). The id is made on the device.
    The teacher can see and remove them; a removed device leaves classroom mode at its next sync."""

    __tablename__ = "classroom_devices"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    class_id: Mapped[str] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(60))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    removed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Share(Base):
    """SHR-01: a code for a copy of a grown-up's lesson, trail or badge set. The package is
    built by the server from the family's (or class's) own rows and holds only cards, media,
    templates, settings and badge designs (SHR-04). A share with photos or voice clips waits
    for the safety team before its code works."""

    __tablename__ = "shares"
    __table_args__ = (
        CheckConstraint("(family_id IS NULL) <> (class_id IS NULL)", name="ck_shares_one_owner"),
    )
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    code: Mapped[str] = mapped_column(String(6), unique=True, index=True)
    family_id: Mapped[str | None] = mapped_column(
        ForeignKey("families.id", ondelete="CASCADE"), nullable=True, index=True
    )
    class_id: Mapped[str | None] = mapped_column(
        ForeignKey("classes.id", ondelete="CASCADE"), nullable=True, index=True
    )
    kind: Mapped[str] = mapped_column(String(8), doc="lesson, trail or badges")
    title: Mapped[str] = mapped_column(String(60))
    package: Mapped[dict] = mapped_column(JSON)
    media: Mapped[list] = mapped_column(JSON, default=list, doc="media ids in the package")
    checklist: Mapped[dict] = mapped_column(
        JSON, default=dict, doc="SHR-03: what the sender confirmed, and when"
    )
    status: Mapped[str] = mapped_column(
        String(10), default="live", doc="review, live, revoked (by the sender) or suspended (MOD-02)"
    )
    created_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    imports: Mapped[int] = mapped_column(Integer, default=0, server_default="0")


class ShareReport(Base):
    """SHR-05: one family's report of a shared lesson. Three families suspend the code."""

    __tablename__ = "share_reports"
    __table_args__ = (UniqueConstraint("share_id", "family_id", name="uq_share_reports_family"),)
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    share_id: Mapped[str] = mapped_column(ForeignKey("shares.id", ondelete="CASCADE"), index=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    reason: Mapped[str] = mapped_column(String(24))
    note: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    answered_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, doc="MOD-03: the reporter was told the outcome"
    )


class ModerationItem(Base):
    """MOD-01: one entry in the safety team's queue: a share waiting for review, a reported
    share, or a photo the image check flagged."""

    __tablename__ = "moderation_items"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    kind: Mapped[str] = mapped_column(String(8), doc="share, report or upload")
    share_id: Mapped[str | None] = mapped_column(
        ForeignKey("shares.id", ondelete="CASCADE"), nullable=True, index=True
    )
    media_id: Mapped[str | None] = mapped_column(ULID, nullable=True, index=True)
    family_id: Mapped[str | None] = mapped_column(
        ForeignKey("families.id", ondelete="CASCADE"), nullable=True, index=True
    )
    reason: Mapped[str] = mapped_column(String(24))
    status: Mapped[str] = mapped_column(String(8), default="open", index=True, doc="open or closed")
    outcome: Mapped[str | None] = mapped_column(String(24), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reminded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ModerationAction(Base):
    """MOD-02: the audit log. Who did what, to what, when and why. Kept when the item goes."""

    __tablename__ = "moderation_actions"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    item_id: Mapped[str | None] = mapped_column(ULID, nullable=True, index=True)
    action: Mapped[str] = mapped_column(String(24))
    target: Mapped[str] = mapped_column(String(40), doc="share code, media id or user id")
    who: Mapped[str] = mapped_column(String(320), doc="the reviewer's email, or 'automatic'")
    why: Mapped[str] = mapped_column(String(300))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class StaffMember(Base):
    """CMS-01: a Trailbuddies staff member and their role. The emails in TB_ADMIN_EMAILS are
    admins without a row (the first admin); everyone else is invited here by an admin."""

    __tablename__ = "staff_members"
    email: Mapped[str] = mapped_column(String(320), primary_key=True)
    role: Mapped[str] = mapped_column(String(12), doc="admin, editor, reviewer or moderator")
    name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    invited_by: Mapped[str | None] = mapped_column(String(320), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AdminLog(Base):
    """CMS-01: every staff change (roles, content edits, publishing) with who, when and what."""

    __tablename__ = "admin_log"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    who: Mapped[str] = mapped_column(String(320))
    action: Mapped[str] = mapped_column(String(32), index=True)
    target: Mapped[str] = mapped_column(String(80))
    detail: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class Plan(Base):
    """PAY-01: a plan staff made in /admin. `families.plan` holds its id. Prices are in the
    currency's smallest unit. Only a family plan can be free."""

    __tablename__ = "plans"
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    audience: Mapped[str] = mapped_column(String(10), doc="family or classroom")
    name: Mapped[str] = mapped_column(String(30))
    blurb: Mapped[str] = mapped_column(String(120), default="", server_default="")
    free: Mapped[bool] = mapped_column(Boolean, default=False)
    prices: Mapped[list] = mapped_column(JSON, default=list, doc="[{currency, month, year}]")
    trial_days: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    limits: Mapped[dict] = mapped_column(JSON, default=dict, doc="see app/plans.py; null = no limit")
    features: Mapped[list] = mapped_column(JSON, default=list, doc="lines shown on the plans page")
    status: Mapped[str] = mapped_column(String(10), default="draft", doc="draft, live or archived")
    position: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    updated_by: Mapped[str | None] = mapped_column(String(320), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (
        CheckConstraint("NOT (audience = 'classroom' AND free)", name="ck_plans_classroom_not_free"),
    )


class PlanDiscount(Base):
    """PAY-01: money off, for everyone (no code) or with a code at checkout."""

    __tablename__ = "plan_discounts"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    name: Mapped[str] = mapped_column(String(60))
    code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    kind: Mapped[str] = mapped_column(String(8), doc="percent or amount")
    value: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    plans: Mapped[list] = mapped_column(JSON, default=list, doc="plan ids; empty = every paid plan")
    period: Mapped[str] = mapped_column(String(5), default="any", doc="any, month or year")
    starts_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    ends_on: Mapped[date | None] = mapped_column(Date, nullable=True, doc="the last day, included")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_by: Mapped[str | None] = mapped_column(String(320), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (UniqueConstraint("code", name="uq_plan_discounts_code"),)


class ContentVersion(Base):
    """CMS-02: a version of the built-in content. Version 1 is the import of the files in the
    code; each publish makes the next. At most one draft at a time, holding only what changed."""

    __tablename__ = "content_versions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    status: Mapped[str] = mapped_column(
        String(10), index=True, doc="draft, submitted, approved (CMS-06) or published"
    )
    note: Mapped[str | None] = mapped_column(String(300), nullable=True)
    created_by: Mapped[str] = mapped_column(String(320))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    published_by: Mapped[str | None] = mapped_column(String(320), nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    self_published: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false", doc="an admin published their own changes"
    )
    release: Mapped[str | None] = mapped_column(String(32), nullable=True, doc="the packs' release name")
    # CMS-06: the review. An editor submits; a reviewer or admin who didn't work on it approves
    # it or sends it back with a comment; an admin publishes.
    submitted_by: Mapped[str | None] = mapped_column(String(320), nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    approved_by: Mapped[str | None] = mapped_column(String(320), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    review_note: Mapped[str | None] = mapped_column(
        String(500), nullable=True, doc="the last send-back comment"
    )
    # CMS-07: a roll back publishes an earlier version's content again as a new version.
    rolled_back_from: Mapped[int | None] = mapped_column(Integer, nullable=True)


class ContentDoc(Base):
    """CMS-02: one document in a version: the subject catalogue, a unit, or a unit's asset
    manifest, or the built-in badges (CMS-08). A version holds only the documents it changed;
    the rest come from earlier ones."""

    __tablename__ = "content_docs"
    __table_args__ = (UniqueConstraint("version_id", "kind", "key", name="uq_content_docs_key"),)
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    version_id: Mapped[int] = mapped_column(ForeignKey("content_versions.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(10), doc="catalogue, unit or assets")
    key: Mapped[str] = mapped_column(String(64), doc="the unit id, or 'catalogue'")
    data: Mapped[dict] = mapped_column(JSON)
    updated_by: Mapped[str] = mapped_column(String(320))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ContentCheck(Base):
    """CMS-14: the owner's review of a built-in unit, one by one. No row means "to review".
    Separate from publishing: a unit children can play stays playable whatever its check."""

    __tablename__ = "content_checks"
    unit_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    state: Mapped[str] = mapped_column(String(10), doc="ok or changes")
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    checked_by: Mapped[str] = mapped_column(String(320))
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ContentAsset(Base):
    """CMS-03: a picture staff uploaded for a built-in unit. It passes the image check, then a
    reviewer or admin approves it before it can be published to children."""

    __tablename__ = "content_assets"
    id: Mapped[str] = mapped_column(ULID, primary_key=True)
    content_type: Mapped[str] = mapped_column(String(32))
    bytes: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(12), default="pending", doc="pending, ready or rejected")
    approval: Mapped[str] = mapped_column(
        String(16), default="waiting", doc="waiting, approved, flagged (the image check) or refused"
    )
    scan: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    label: Mapped[str | None] = mapped_column(String(80), nullable=True, doc="what it shows")
    uploaded_by: Mapped[str] = mapped_column(String(320))
    approved_by: Mapped[str | None] = mapped_column(String(320), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
