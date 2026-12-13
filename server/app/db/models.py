from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Prescription(Base):
    __tablename__ = "prescriptions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(200), default="")
    doctor: Mapped[str] = mapped_column(String(200), default="UNREADABLE")
    clinic: Mapped[str] = mapped_column(String(200), default="")
    prescribed_date: Mapped[str] = mapped_column(String(64), default="")
    patient_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    patient_age: Mapped[str | None] = mapped_column(String(32), nullable=True)
    diagnosis: Mapped[str | None] = mapped_column(String(300), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="draft_unconfirmed")
    reader_primary: Mapped[str] = mapped_column(String(64), default="")
    reader_secondary: Mapped[str | None] = mapped_column(String(64), nullable=True)
    consent_cloud: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    pages: Mapped[list["PrescriptionPage"]] = relationship(
        back_populates="prescription", cascade="all, delete-orphan"
    )
    medicines: Mapped[list["Medicine"]] = relationship(
        back_populates="prescription", cascade="all, delete-orphan"
    )


class ConsentRecord(Base):
    """What the user agreed to when a prescription was uploaded."""

    __tablename__ = "consents"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    prescription_id: Mapped[str] = mapped_column(String(64), index=True)
    store: Mapped[bool] = mapped_column(Boolean, default=False)
    cloud: Mapped[bool] = mapped_column(Boolean, default=False)
    given_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PrescriptionPage(Base):
    __tablename__ = "prescription_pages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    prescription_id: Mapped[str] = mapped_column(ForeignKey("prescriptions.id", ondelete="CASCADE"))
    page_index: Mapped[int] = mapped_column(Integer)
    encrypted_image_path: Mapped[str] = mapped_column(String(500))
    encrypted_thumb_path: Mapped[str] = mapped_column(String(500), default="")
    quality_score: Mapped[float] = mapped_column(Float, default=0.0)
    retake_reasons_json: Mapped[str] = mapped_column(Text, default="[]")
    width: Mapped[int] = mapped_column(Integer, default=0)
    height: Mapped[int] = mapped_column(Integer, default=0)

    prescription: Mapped["Prescription"] = relationship(back_populates="pages")


class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    prescription_id: Mapped[str] = mapped_column(ForeignKey("prescriptions.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(200))
    strength: Mapped[str] = mapped_column(String(64), default="UNREADABLE")
    form: Mapped[str] = mapped_column(String(32), default="UNREADABLE")
    dose: Mapped[str] = mapped_column(String(64), default="UNREADABLE")
    frequency_raw: Mapped[str] = mapped_column(String(120), default="UNREADABLE")
    parsed_schedule_json: Mapped[str] = mapped_column(Text, default="{}")
    food_timing: Mapped[str] = mapped_column(String(32), default="UNREADABLE")
    duration_days: Mapped[str] = mapped_column(String(32), default="UNREADABLE")
    start_date: Mapped[str | None] = mapped_column(String(32), nullable=True)
    end_date: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_ongoing: Mapped[bool] = mapped_column(Boolean, default=False)
    refill_days_before: Mapped[int] = mapped_column(Integer, default=3)
    instructions: Mapped[str] = mapped_column(Text, default="")
    page_index: Mapped[int] = mapped_column(Integer, default=0)
    source_line_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    bbox_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    prescription: Mapped["Prescription"] = relationship(back_populates="medicines")


class Reminder(Base):
    __tablename__ = "reminders"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    medicine_id: Mapped[str] = mapped_column(ForeignKey("medicines.id", ondelete="CASCADE"))
    prescription_id: Mapped[str] = mapped_column(ForeignKey("prescriptions.id", ondelete="CASCADE"))
    scheduled_at_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    local_time_hhmm: Mapped[str] = mapped_column(String(8))
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata")
    group_key: Mapped[str] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(24), default="pending")
    snoozed_until_utc: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    response_source: Mapped[str | None] = mapped_column(String(24), nullable=True)


class PushSubscription(Base):
    __tablename__ = "push_subscriptions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    endpoint: Mapped[str] = mapped_column(Text, unique=True)
    p256dh: Mapped[str] = mapped_column(Text)
    auth: Mapped[str] = mapped_column(Text)
    user_agent: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class UserSettings(Base):
    __tablename__ = "user_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    lang: Mapped[str] = mapped_column(String(8), default="te")
    voice_speed: Mapped[float] = mapped_column(Float, default=0.9)
    text_size: Mapped[str] = mapped_column(String(16), default="normal")
    high_contrast: Mapped[bool] = mapped_column(Boolean, default=False)
    reduced_motion: Mapped[bool] = mapped_column(Boolean, default=False)
    meal_times_json: Mapped[str] = mapped_column(
        Text,
        default='{"morning":"08:00","afternoon":"13:00","night":"20:00","before_offset_min":-30,"after_offset_min":30}',
    )
    reader_mode: Mapped[str] = mapped_column(String(32), default="auto")
    cloud_consent: Mapped[bool] = mapped_column(Boolean, default=False)
    missed_window_minutes: Mapped[int] = mapped_column(Integer, default=120)
    refill_lead_days: Mapped[int] = mapped_column(Integer, default=3)
    demo_clock_offset_hours: Mapped[int] = mapped_column(Integer, default=0)


class ReaderMetric(Base):
    __tablename__ = "reader_metrics"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    reader_id: Mapped[str] = mapped_column(String(64))
    success: Mapped[bool] = mapped_column(Boolean)
    latency_ms: Mapped[int] = mapped_column(Integer)
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class VoiceWebhookEvent(Base):
    """Stored post-call payloads from Edesy Vani (subscription or per-agent webhook)."""

    __tablename__ = "voice_webhook_events"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    external_event_id: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    event_type: Mapped[str] = mapped_column(String(64), index=True)
    agent_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    conversation_id: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    disposition: Mapped[str | None] = mapped_column(String(64), nullable=True)
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    transcript: Mapped[str | None] = mapped_column(Text, nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    payload_json: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
