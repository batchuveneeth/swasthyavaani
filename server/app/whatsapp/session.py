from __future__ import annotations

from dataclasses import dataclass, field
import re
import time

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import Medicine, Prescription

ASK_DOCTOR = re.compile(
    r"(doctor|dr\.?|డాక్టర్|వైద్యుడు)",
    re.I,
)
ASK_CLINIC = re.compile(
    r"(clinic|hospital|ఆసుపత్రి|క్లినిక్|voopiri|voopiri)",
    re.I,
)
ASK_MED_LIST = re.compile(
    r"(medicine|meds?|drugs?|tablets?|pills?|గులిక|మందు|మందులు|mandu|mandulu|"
    r"medicine\s*name|పేరు|ఏ\s*మందు|what.*(medicine|drug)|list)",
    re.I,
)
ASK_DOSE = re.compile(
    r"(dose|dosage|how\s*much|ఎంత|డోస్|మోతాదు)",
    re.I,
)
ASK_FREQ = re.compile(
    r"(frequency|how\s*often|ఎన్ని\s*సార్లు|ఫ్రీక్వెన్సీ|రోజుకి)",
    re.I,
)
ASK_RECAP = re.compile(
    r"(summary|recap|repeat|మళ్లీ|సారాంశం|చిట్టీ|prescription|ప్రిస్క్రిప్షన్|చదవు|read\s*again)",
    re.I,
)
SYMPTOM_TRIAGE = re.compile(
    r"(fever|jwaram|జ్వర|pain|నొప్పి|chest|breath|ఊపిరి|headache|తల|vomit|వాంతి|"
    r"cough|దగ్గు|symptom|లక్షణ|emergency|108)",
    re.I,
)


@dataclass
class WhatsAppUserSession:
    wa_id: str
    prescription_id: str | None = None
    last_summary_te: str = ""
    updated_at: float = field(default_factory=time.time)


_sessions: dict[str, WhatsAppUserSession] = {}


def get_session(wa_id: str) -> WhatsAppUserSession:
    row = _sessions.get(wa_id)
    if row is None:
        row = WhatsAppUserSession(wa_id=wa_id)
        _sessions[wa_id] = row
    row.updated_at = time.time()
    return row


def clear_prescription_context(sess: WhatsAppUserSession) -> None:
    sess.prescription_id = None
    sess.last_summary_te = ""


def _load_rx(db: Session, rx_id: str) -> tuple[Prescription | None, list[Medicine]]:
    rx = db.get(Prescription, rx_id)
    if rx is None:
        return None, []
    meds = list(db.execute(select(Medicine).where(Medicine.prescription_id == rx_id)).scalars().all())
    return rx, meds


def format_medicine_lines(meds: list[Medicine]) -> list[str]:
    lines: list[str] = []
    for med in meds:
        if not med.name or med.name == "UNREADABLE":
            continue
        part = f"• {med.name}"
        if med.strength and med.strength != "UNREADABLE":
            part += f" ({med.strength})"
        if med.dose and med.dose != "UNREADABLE":
            part += f" — డోస్: {med.dose}"
        if med.frequency_raw and med.frequency_raw != "UNREADABLE":
            part += f", {med.frequency_raw}"
        lines.append(part)
    return lines


def format_full_prescription_te(db: Session, rx_id: str) -> str:
    rx, meds = _load_rx(db, rx_id)
    if rx is None:
        return "ఈ ప్రిస్క్రిప్షన్ సెషన్ కాలిసింది. కొత్త PDF/ఫోటో పంపండి."
    lines = [f"ప్రిస్క్రిప్షన్ {rx_id}:"]
    if rx.doctor and rx.doctor != "UNREADABLE":
        lines.append(f"డాక్టర్: {rx.doctor}")
    if rx.clinic:
        lines.append(f"క్లినిక్: {rx.clinic}")
    if rx.patient_name:
        lines.append(f"రోగి: {rx.patient_name}")
    if rx.diagnosis:
        lines.append(f"గుర్తింపు: {rx.diagnosis}")
    med_lines = format_medicine_lines(meds)
    if med_lines:
        lines.append("\nమందులు:")
        lines.extend(med_lines)
    else:
        lines.append("\nమందు పేర్లు చదవలేకపోయాము (ఫోటో స్పష్టంగా లేదు). మళ్లీ పంపండి.")
    lines.append("\n(నిర్ధారణ కాదు — డాక్టర్‌ని అడగండి.)")
    return "\n".join(lines)


def _match_medicine_in_question(meds: list[Medicine], question: str) -> Medicine | None:
    q = question.lower()
    for med in meds:
        name = (med.name or "").strip()
        if len(name) >= 3 and name.lower() in q:
            return med
        # partial token match for long names
        for token in name.lower().split():
            if len(token) >= 4 and token in q:
                return med
    return None


def answer_from_prescription(db: Session, rx_id: str, question: str) -> str:
    """Grounded replies from the active WhatsApp prescription until a new file is sent."""
    rx, meds = _load_rx(db, rx_id)
    if rx is None:
        return "ఈ ప్రిస్క్రిప్షన్ లేదు. కొత్త PDF/ఫోటో పంపండి."

    q = question.strip()
    if not q:
        return format_full_prescription_te(db, rx_id)

    if ASK_RECAP.search(q):
        return format_full_prescription_te(db, rx_id)

    if ASK_DOCTOR.search(q):
        doc = rx.doctor if rx.doctor and rx.doctor != "UNREADABLE" else "చదవలేకపోయాము"
        return f"డాక్టర్: {doc}"

    if ASK_CLINIC.search(q):
        clinic = rx.clinic or "చదవలేకపోయాము"
        return f"క్లినిక్/ఆసుపత్రి: {clinic}"

    matched = _match_medicine_in_question(meds, q)
    if matched:
        return (
            f"{matched.name}:\n"
            f"  డోస్: {matched.dose}\n"
            f"  ఫ్రీక్వెన్సీ: {matched.frequency_raw}\n"
            f"  భోజనం: {matched.food_timing}\n"
            f"  సూచనలు: {matched.instructions or '—'}\n"
            "(డాక్టర్ నిర్ధారణ కాదు.)"
        )

    med_lines = format_medicine_lines(meds)

    if ASK_MED_LIST.search(q) or ASK_DOSE.search(q) or ASK_FREQ.search(q):
        if not med_lines:
            return (
                "మందు పేర్లు ఈ చిత్రం/ PDF నుండి స్పష్టంగా కనిపించలేదు. "
                "దయచేసి పేపర్ నేరుగా, లైట్ బాగా ఉండేలా మళ్లీ ఫోటో పంపండి."
            )
        if ASK_DOSE.search(q) or ASK_FREQ.search(q):
            return "ఒక్కొక్క మందు కోసం పేరు టైప్ చేయండి. లేదా:\n" + "\n".join(med_lines)
        return "ఈ చిట్టీలో చదివిన మందులు:\n" + "\n".join(med_lines)

    # Default: stay on prescription context (do not fall through to symptom triage)
    if med_lines:
        return (
            "మీ ప్రిస్క్రిప్షన్ సెషన్ చురుకుగా ఉంది. అడగండి:\n"
            "• మందు పేర్లు\n• ఒక మందు పేరు (డోస్/ఫ్రీక్వెన్సీ)\n• డాక్టర్ / క్లినిక్\n• సారాంశం\n\n"
            + "\n".join(med_lines[:6])
        )
    return format_full_prescription_te(db, rx_id)


def is_symptom_triage_intent(question: str) -> bool:
    return bool(SYMPTOM_TRIAGE.search(question))