"""An adult added with "Add me too" (ONB-08) may skip the birth date: learners.birth_year and
birth_month become nullable. A learner with no birth date is an adult (18+); children always
have one.

Revision ID: 0020
Revises: 0019
Create Date: 2026-12-16 09:30:00
"""

from datetime import UTC, datetime

import sqlalchemy as sa

from alembic import op

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("learners") as batch_op:
        batch_op.alter_column("birth_year", existing_type=sa.Integer(), nullable=True)
        batch_op.alter_column("birth_month", existing_type=sa.Integer(), nullable=True)


def downgrade() -> None:
    # Adults without a birth date get January of the year they would have turned 18 at the latest.
    year = datetime.now(UTC).year - 18
    op.execute(f"UPDATE learners SET birth_year = {year}, birth_month = 1 WHERE birth_year IS NULL")
    with op.batch_alter_table("learners") as batch_op:
        batch_op.alter_column("birth_year", existing_type=sa.Integer(), nullable=False)
        batch_op.alter_column("birth_month", existing_type=sa.Integer(), nullable=False)
