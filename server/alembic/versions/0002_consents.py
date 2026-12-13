"""consent records

Revision ID: 0002_consents
Revises: 0001_initial
Create Date: 2026-12-13
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_consents"
down_revision: Union[str, Sequence[str], None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    if sa.inspect(op.get_bind()).has_table("consents"):
        return  # already made by the app at startup
    op.create_table(
        "consents",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column("prescription_id", sa.String(length=64), nullable=False),
        sa.Column("store", sa.Boolean(), nullable=False),
        sa.Column("cloud", sa.Boolean(), nullable=False),
        sa.Column("given_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_consents_prescription_id", "consents", ["prescription_id"])


def downgrade() -> None:
    op.drop_table("consents")
