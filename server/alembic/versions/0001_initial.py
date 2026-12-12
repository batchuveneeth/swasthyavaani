"""initial schema

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-10
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "prescriptions",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("doctor", sa.String(length=200), nullable=False),
        sa.Column("clinic", sa.String(length=200), nullable=False),
        sa.Column("prescribed_date", sa.String(length=64), nullable=False),
        sa.Column("patient_name", sa.String(length=200), nullable=True),
        sa.Column("patient_age", sa.String(length=32), nullable=True),
        sa.Column("diagnosis", sa.String(length=300), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("reader_primary", sa.String(length=64), nullable=False),
        sa.Column("reader_secondary", sa.String(length=64), nullable=True),
        sa.Column("consent_cloud", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "prescription_pages",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column("prescription_id", sa.String(length=64), sa.ForeignKey("prescriptions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("page_index", sa.Integer(), nullable=False),
        sa.Column("encrypted_image_path", sa.String(length=500), nullable=False),
        sa.Column("encrypted_thumb_path", sa.String(length=500), nullable=False),
        sa.Column("quality_score", sa.Float(), nullable=False),
        sa.Column("retake_reasons_json", sa.Text(), nullable=False),
        sa.Column("width", sa.Integer(), nullable=False),
        sa.Column("height", sa.Integer(), nullable=False),
    )
    op.create_table(
        "medicines",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column("prescription_id", sa.String(length=64), sa.ForeignKey("prescriptions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("strength", sa.String(length=64), nullable=False),
        sa.Column("form", sa.String(length=32), nullable=False),
        sa.Column("dose", sa.String(length=64), nullable=False),
        sa.Column("frequency_raw", sa.String(length=120), nullable=False),
        sa.Column("parsed_schedule_json", sa.Text(), nullable=False),
        sa.Column("food_timing", sa.String(length=32), nullable=False),
        sa.Column("duration_days", sa.String(length=32), nullable=False),
        sa.Column("start_date", sa.String(length=32), nullable=True),
        sa.Column("end_date", sa.String(length=32), nullable=True),
        sa.Column("is_ongoing", sa.Boolean(), nullable=False),
        sa.Column("refill_days_before", sa.Integer(), nullable=False),
        sa.Column("instructions", sa.Text(), nullable=False),
        sa.Column("page_index", sa.Integer(), nullable=False),
        sa.Column("source_line_index", sa.Integer(), nullable=True),
        sa.Column("bbox_json", sa.Text(), nullable=True),
        sa.Column("confirmed", sa.Boolean(), nullable=False),
        sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_table(
        "reminders",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column("medicine_id", sa.String(length=64), sa.ForeignKey("medicines.id", ondelete="CASCADE"), nullable=False),
        sa.Column("prescription_id", sa.String(length=64), sa.ForeignKey("prescriptions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scheduled_at_utc", sa.DateTime(timezone=True), nullable=False),
        sa.Column("local_time_hhmm", sa.String(length=8), nullable=False),
        sa.Column("timezone", sa.String(length=64), nullable=False),
        sa.Column("group_key", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("snoozed_until_utc", sa.DateTime(timezone=True), nullable=True),
        sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("response_source", sa.String(length=24), nullable=True),
    )
    op.create_table(
        "push_subscriptions",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column("endpoint", sa.Text(), nullable=False, unique=True),
        sa.Column("p256dh", sa.Text(), nullable=False),
        sa.Column("auth", sa.Text(), nullable=False),
        sa.Column("user_agent", sa.String(length=300), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "user_settings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("lang", sa.String(length=8), nullable=False),
        sa.Column("voice_speed", sa.Float(), nullable=False),
        sa.Column("text_size", sa.String(length=16), nullable=False),
        sa.Column("high_contrast", sa.Boolean(), nullable=False),
        sa.Column("reduced_motion", sa.Boolean(), nullable=False),
        sa.Column("meal_times_json", sa.Text(), nullable=False),
        sa.Column("reader_mode", sa.String(length=32), nullable=False),
        sa.Column("cloud_consent", sa.Boolean(), nullable=False),
        sa.Column("missed_window_minutes", sa.Integer(), nullable=False),
        sa.Column("refill_lead_days", sa.Integer(), nullable=False),
        sa.Column("demo_clock_offset_hours", sa.Integer(), nullable=False),
    )
    op.create_table(
        "reader_metrics",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column("reader_id", sa.String(length=64), nullable=False),
        sa.Column("success", sa.Boolean(), nullable=False),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("error_code", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("reader_metrics")
    op.drop_table("user_settings")
    op.drop_table("push_subscriptions")
    op.drop_table("reminders")
    op.drop_table("medicines")
    op.drop_table("prescription_pages")
    op.drop_table("prescriptions")
