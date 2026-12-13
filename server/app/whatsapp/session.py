from __future__ import annotations

from dataclasses import dataclass, field
import re
import time

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import Medicine, Prescription
from app.parser.rules import MedicineCatalog
from app.whatsapp.display import (
    clean_display_name,
    detect_reply_lang,
    format_full_summary,
    format_medicine_block,
    format_medicine_list_answer,
    format_medicine_list_from_db,
)

ASK_DOCTOR = re.compile(
    r"(doctor|dr\.?|డాక్టర్|వైద్యుడు)",
    re.I,
)
ASK_CLINIC = re.compile(
    r"(clinic|hospital|ఆసుపత్రి|క్లినిక్|center|centre)",
    re.I,
)
ASK_MED_LIST = re.compile(
    r"(medicine\s*names?|meds?|drugs?|tablets?|pills?|list\s*of|what.*(medicine|med|drug)|"
    r"గులిక|మందు|మందులు|mandu|mandulu|medicine\s*name|పేరు|ఏ\s*మందు)",
    re.I,
)
ASK_DOSE = re.compile(
    r"(dose|dosage|how\s*much|how\s*to\s*take|ఎంత|డోస్|మోతాదు)",
    re.I,
)
ASK_FREQ = re.compile(
    r"(frequency|how\s*often|when\s*to\s*take|ఎన్ని\s*సార్లు|ఫ్రీక్వెన్సీ|రోజుకి|ఎప్పుడు)",
    re.I,
)
ASK_RECAP = re.compile(
    r"(summary|recap|repeat|full\s*details|మళ్లీ|సారాంశం|చిట్టీ|prescription|ప్రిస్క్రిప్షన్)",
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


def _load_rx(db: Session, rx_id: str) -> tuple[Prescription | None, list[Medicine]]:
    rx = db.get(Prescription, rx_id)
    if rx is None:
        return None, []
    meds = list(db.execute(select(Medicine).where(Medicine.prescription_id == rx_id)).scalars().all())
    return rx, meds


def _match_medicine_in_question(meds: list[Medicine], question: str, catalog: MedicineCatalog | None) -> Medicine | None:
    q = question.lower()
    for med in meds:
        raw = (med.name or "").strip()
        display, _ = clean_display_name(raw, catalog)
        for candidate in (raw, display):
            if len(candidate) >= 3 and candidate.lower() in q:
                return med
            for token in candidate.lower().split():
                if len(token) >= 4 and token in q:
                    return med
    return None


def _single_med_answer(med: Medicine, catalog: MedicineCatalog | None, lang: str) -> str:
    block = format_medicine_block(med, 1, catalog, lang=lang)
    if block:
        return block
    return (
        "Could not read this medicine clearly. Try another spelling from the photo."
        if lang == "en"
        else "ఈ మందు స్పష్టంగా కనిపించలేదు. ఫోటోలో ఉన్న పేరు టైప్ చేయండి."
    )


def answer_from_prescription(
    db: Session,
    rx_id: str,
    question: str,
    catalog: MedicineCatalog | None = None,
) -> str:
    rx, meds = _load_rx(db, rx_id)
    if rx is None:
        return (
            "This prescription session expired. Send a new photo or PDF.\n"
            "ఈ సెషన్ ముగిసింది. కొత్త ఫోటో/PDF పంపండి."
        )

    q = question.strip()
    lang = detect_reply_lang(q)

    if not q:
        return format_full_summary(rx, meds, catalog, lang=lang if lang != "both" else "both")

    if ASK_RECAP.search(q):
        return format_full_summary(rx, meds, catalog, lang=lang if lang != "both" else "both")

    if ASK_DOCTOR.search(q):
        doc = rx.doctor if rx.doctor and rx.doctor != "UNREADABLE" else None
        if not doc:
            return (
                "Doctor name was not read clearly from the image."
                if lang == "en"
                else "డాక్టర్ పేరు స్పష్టంగా కనిపించలేదు." if lang == "te" else "Doctor / డాక్టర్: not read clearly."
            )
        if lang == "te":
            return f"👨‍⚕️ డాక్టర్: {doc}"
        if lang == "en":
            return f"👨‍⚕️ Doctor: {doc}"
        return f"👨‍⚕️ Doctor / డాక్టర్: {doc}"

    if ASK_CLINIC.search(q):
        clinic = (rx.clinic or "").strip().rstrip(":") or None
        if not clinic:
            return (
                "Clinic name was not read clearly."
                if lang == "en"
                else "క్లినిక్ పేరు స్పష్టంగా కనిపించలేదు." if lang == "te" else "Clinic / క్లినిక్: not read clearly."
            )
        if lang == "te":
            return f"🏥 క్లినిక్: {clinic}"
        if lang == "en":
            return f"🏥 Clinic: {clinic}"
        return f"🏥 Clinic / క్లినిక్: {clinic}"

    matched = _match_medicine_in_question(meds, q, catalog)
    if matched:
        return _single_med_answer(matched, catalog, lang if lang != "both" else "both")

    med_blocks = format_medicine_list_from_db(meds, catalog, lang=lang if lang != "both" else "both")

    if ASK_MED_LIST.search(q):
        return format_medicine_list_answer(rx, meds, catalog, lang=lang if lang != "both" else "both")

    if (ASK_DOSE.search(q) or ASK_FREQ.search(q)) and med_blocks:
        hint = (
            "Type the medicine name for dose details, e.g. *Duolin dose*."
            if lang == "en"
            else "డోస్ కోసం మందు పేరు టైప్ చేయండి. ఉదా: *Duolin డోస్*."
            if lang == "te"
            else "Type a medicine name for dose / డోస్, e.g. *Duolin*."
        )
        return hint + "\n\n" + "\n\n".join(med_blocks[:5])

    if med_blocks:
        menu = (
            "You can ask:\n• medicine names\n• dose for <name>\n• doctor / clinic / summary"
            if lang == "en"
            else "ఇలా అడగవచ్చు:\n• మందు పేర్లు\n• <పేరు> డోస్\n• డాక్టర్ / క్లినిక్ / సారాంశం"
            if lang == "te"
            else "Ask | అడగండి:\n• medicine names / మందు పేర్లు\n• dose for <name>\n• doctor / clinic / summary"
        )
        return menu + "\n\n" + "\n\n".join(med_blocks[:4])

    return format_medicine_list_answer(rx, meds, catalog, lang=lang if lang != "both" else "both")


def is_symptom_triage_intent(question: str) -> bool:
    return bool(SYMPTOM_TRIAGE.search(question))