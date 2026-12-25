"""Plans, prices and discounts set by staff in /admin (PAY-01). The three plans start as drafts,
with the limits the code had until now and no prices, so families see nothing until staff publish.

Revision ID: 0022
Revises: 0021
Create Date: 2026-12-25 12:30:00
"""

from datetime import UTC, datetime

import sqlalchemy as sa

from alembic import op

revision = "0022"
down_revision = "0021"
branch_labels = None
depends_on = None


def upgrade() -> None:
    plans = op.create_table(
        "plans",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("audience", sa.String(length=10), nullable=False),
        sa.Column("name", sa.String(length=30), nullable=False),
        sa.Column("blurb", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("free", sa.Boolean(), nullable=False),
        sa.Column("prices", sa.JSON(), nullable=False),
        sa.Column("trial_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("limits", sa.JSON(), nullable=False),
        sa.Column("features", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=10), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("updated_by", sa.String(length=320), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("NOT (audience = 'classroom' AND free)", name="ck_plans_classroom_not_free"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "plan_discounts",
        sa.Column("id", sa.String(length=26), nullable=False),
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.Column("code", sa.String(length=20), nullable=True),
        sa.Column("kind", sa.String(length=8), nullable=False),
        sa.Column("value", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=True),
        sa.Column("plans", sa.JSON(), nullable=False),
        sa.Column("period", sa.String(length=5), nullable=False),
        sa.Column("starts_on", sa.Date(), nullable=True),
        sa.Column("ends_on", sa.Date(), nullable=True),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("updated_by", sa.String(length=320), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code", name="uq_plan_discounts_code"),
    )
    start = {"blurb": "", "prices": [], "trial_days": 0, "features": [], "status": "draft"}
    start |= {"updated_by": None, "updated_at": datetime.now(UTC)}
    family = {"lessons": None, "cards": None}
    op.bulk_insert(
        plans,
        [
            {**start, "id": "free", "audience": "family", "name": "Free", "free": True, "position": 0}
            | {"limits": {"learners": 1, "devices": 2, **family}},
            {**start, "id": "family", "audience": "family", "name": "Family", "free": False, "position": 1}
            | {"limits": {"learners": 6, "devices": 6, **family}},
            {**start, "id": "classroom", "audience": "classroom", "name": "Classroom", "free": False}
            | {"position": 2, "limits": {"teachers": 1, "classes": None, "students": None}},
        ],
    )


def downgrade() -> None:
    op.drop_table("plan_discounts")
    op.drop_table("plans")
