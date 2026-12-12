"""Strict schemas for prescription extraction, validation, and consensus output."""
from __future__ import annotations

from typing import Generic, Literal, TypeVar
from pydantic import BaseModel, ConfigDict, Field, field_validator

T = TypeVar("T")

UNREADABLE = "UNREADABLE"

AllowedForm = Literal["Tab", "Cap", "Syp", "Inj", "Oint", "Drops", "Inhaler", "Powder", "Other", "UNREADABLE"]
AllowedFoodTiming = Literal["before_food", "after_food", "with_food", "any", "UNREADABLE"]
FieldStatus = Literal["agreed", "flagged", "confirmed", "marked_unreadable"]
FlagReason = Literal["disagreement", "unreadable", "unknown_medicine", "plausibility", "single_reader"]


class RawMedicineOutput(BaseModel):
    """Strict output expected from every PrescriptionReader (R1-R4). Rejects malformed/extra fields."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=200)
    strength: str = Field(default=UNREADABLE, max_length=64)
    form: AllowedForm = UNREADABLE
    dose: str = Field(default=UNREADABLE, max_length=64)
    frequency: str = Field(default=UNREADABLE, max_length=120)
    food_timing: AllowedFoodTiming = UNREADABLE
    duration_days: int | Literal["till_finished", "ongoing", "UNREADABLE"] = UNREADABLE
    instructions: str = Field(default="", max_length=300)
    page_index: int = Field(default=0, ge=0)
    source_line_index: int | None = Field(default=None, ge=0)
    bbox: tuple[float, float, float, float] | None = None

    @field_validator("duration_days")
    @classmethod
    def check_duration(cls, v: int | str) -> int | str:
        if isinstance(v, int) and (v <= 0 or v > 730):
            raise ValueError("duration_days out of valid range (1..730)")
        return v


class RawPrescriptionOutput(BaseModel):
    """Strict extraction schema returned by each reader before consensus."""

    model_config = ConfigDict(extra="forbid")

    doctor: str = Field(default=UNREADABLE, max_length=200)
    clinic: str = Field(default="", max_length=200)
    date: str = Field(default="", max_length=64)
    patient_name: str | None = Field(default=None, max_length=200)
    patient_age: str | None = Field(default=None, max_length=32)
    diagnosis: str | None = Field(default=None, max_length=300)
    medicines: list[RawMedicineOutput] = Field(default_factory=list, max_length=30)


class FieldValue(BaseModel, Generic[T]):
    value: T
    primary_value: T | None = None
    secondary_value: T | None = None
    status: FieldStatus
    flag_reasons: list[FlagReason] = Field(default_factory=list)


class DuplicateNotice(BaseModel):
    prescription_id: str
    medicine_name: str


class ExtractedMedicine(BaseModel):
    id: str
    name: FieldValue[str]
    strength: FieldValue[str]
    form: FieldValue[str]
    dose: FieldValue[str]
    frequency: FieldValue[str]
    parsed_schedule: dict[str, object]
    food_timing: FieldValue[str]
    duration_days: FieldValue[int | str]
    instructions: FieldValue[str]
    page_index: int = 0
    source_line_index: int | None = None
    bbox: tuple[float, float, float, float] | None = None
    suggestions: list[str] = Field(default_factory=list)
    plausibility_flags: list[str] = Field(default_factory=list)
    duplicate_notice: DuplicateNotice | None = None


class PageQuality(BaseModel):
    page_index: int
    quality_score: float
    retake_reasons: list[str]
    width: int
    height: int


class ReadersUsed(BaseModel):
    primary: str
    secondary: str | None = None
    fallback_triggered: bool = False


class ExtractionHeader(BaseModel):
    doctor: FieldValue[str]
    clinic: FieldValue[str]
    date: FieldValue[str]
    patient_name: FieldValue[str | None]
    patient_age: FieldValue[str | None]
    diagnosis: FieldValue[str | None]


class ExtractionResult(BaseModel):
    prescription_id: str
    readers_used: ReadersUsed
    pages: list[PageQuality]
    header: ExtractionHeader
    medicines: list[ExtractedMedicine]
