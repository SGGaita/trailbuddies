"""A teen or adult's quiet buddy (BUD-10): learners.buddy_mode, null or "quiet".

Revision ID: 0019
Revises: 0018
Create Date: 2026-12-09 02:10:00
"""

import sqlalchemy as sa

from alembic import op

revision = "0019"
down_revision = "0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("learners", sa.Column("buddy_mode", sa.String(length=8), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("learners") as batch_op:
        batch_op.drop_column("buddy_mode")
