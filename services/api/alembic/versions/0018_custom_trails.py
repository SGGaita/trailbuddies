"""Custom trails (BLD-11): family lessons chained into a mini-trail with a checkpoint game.

Revision ID: 0018
Revises: 0017
Create Date: 2026-12-08 23:22:13
"""

import sqlalchemy as sa

from alembic import op

revision = "0018"
down_revision = "0017"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "custom_trails",
        sa.Column("id", sa.String(length=26), nullable=False),
        sa.Column("family_id", sa.String(length=26), nullable=False),
        sa.Column("title", sa.String(length=40), nullable=False),
        sa.Column("lessons", sa.JSON(), nullable=False),
        sa.Column("checkpoint", sa.String(length=8), nullable=False, server_default="jigsaw"),
        sa.Column("assigned", sa.JSON(), nullable=False),
        sa.Column("created_by", sa.String(length=26), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["family_id"], ["families.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_custom_trails_family_id", "custom_trails", ["family_id"])


def downgrade() -> None:
    op.drop_index("ix_custom_trails_family_id", table_name="custom_trails")
    op.drop_table("custom_trails")
