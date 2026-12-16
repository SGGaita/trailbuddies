"""RWD-06 treasure room: learners.room holds what's where ({spots, wallpaper, floor}).

Revision ID: 0021
Revises: 0020
Create Date: 2026-12-16 15:00:00
"""

import sqlalchemy as sa

from alembic import op

revision = "0021"
down_revision = "0020"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("learners", sa.Column("room", sa.JSON(), nullable=False, server_default="{}"))


def downgrade() -> None:
    with op.batch_alter_table("learners") as batch_op:
        batch_op.drop_column("room")
