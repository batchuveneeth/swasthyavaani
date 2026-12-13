"""User-facing prescription text for WhatsApp (clarity over raw OCR)."""
from __future__ import annotations

import re
from typing import TYPE_CHECKING

from app.db.models import Medicine, Prescription
from app.readers.schema import ExtractionResult

if TYPE_CHECKING:
    from app.parser.rules import MedicineCatalog

_NOISE_CHARS = re.compile(r"[\]\[\(\)'\"@#|\\`~^]+")
_ALPHA_WORD = re.compile(r"[A-Za-z][A-Za-z0-9+\-]{2,}")


def short_disclaimer() -> str:
    return (
        "\n\n—\n"
        "⚠️ Draft read — not medical advice. Confirm with your doctor.\n"
        "ఇది వైద్య సలహా కాదు. డాక్టర్‌తో నిర్ధారించండి."
    )


def wrap_whatsapp_message(body: str, *, disclaimer: bool = True) -> str:
    text = body.strip()
    if disclaimer:
        text += short_disclaimer()
    return text[:4096]


def detect_reply_lang(user_text: str) -> str:
    """te | en | both"""
    if re.search(r"[\u0C00-\u0C7F]", user_text):
        return "te"
    if re.search(r"[A-Za-z]{3,}", user_text):
        return "en"
    return "both"


def _readability(name: str) -> float:
    if not name:
        return 0.0
    letters = sum(1 for c in name if c.isalpha())
    return letters / len(name)


def clean_display_name(raw: str, catalog: MedicineCatalog | None = None) -> tuple[str, str]:
    """Return (display_name, confidence) where confidence is high|guess|unclear."""
    original = (raw or "").strip()
    if not original or original.upper() == "UNREADABLE":
        return "", "unclear"

    if catalog:
        exact = catalog.find_exact(original)
        if exact:
            return str(exact["name"]), "high"

    scrubbed = _NOISE_CHARS.sub(" ", original)
    scrubbed = re.sub(r"\s+", " ", scrubbed).strip()
    if _readability(scrubbed) >= 0.62 and len(scrubbed) >= 4:
        if catalog:
            suggestions = catalog.suggest(scrubbed, limit=1, score_cutoff=78)
            if suggestions:
                return suggestions[0], "high"
        return _title_drug(scrubbed), "high" if _readability(scrubbed) >= 0.75 else "guess"

    for word in sorted(_ALPHA_WORD.findall(original), key=len, reverse=True):
        if len(word) < 4:
            continue
        if catalog:
            suggestions = catalog.suggest(word, limit=1, score_cutoff=72)
            if suggestions:
                return suggestions[0], "guess"
        if sum(c.isalpha() for c in word) / len(word) >= 0.85:
            return _title_drug(word), "guess"

    if _readability(original) >= 0.45:
        return _title_drug(scrubbed or original), "guess"
    return "", "unclear"


def _title_drug(name: str) -> str:
    if name.isupper() and len(name) <= 24:
        return name.title()
    return name


def _fmt_field(value: str | None, *, te_label: str, en_label: str, lang: str) -> str | None:
    if not value or value == "UNREADABLE" or not str(value).strip():
        return None
    v = str(value).strip()
    if lang == "te":
        return f"   {te_label}: {v}"
    if lang == "en":
        return f"   {en_label}: {v}"
    return f"   {en_label} / {te_label}: {v}"


def format_medicine_block(
    med: Medicine,
    index: int,
    catalog: MedicineCatalog | None,
    *,
    lang: str = "both",
) -> str | None:
    display, confidence = clean_display_name(med.name or "", catalog)
    if not display:
        return None

    lines: list[str] = []
    if confidence == "guess":
        lines.append(f"{index}. ~{display} (name may need checking)")
    else:
        lines.append(f"{index}. {display}")

    strength = med.strength if med.strength != "UNREADABLE" else ""
    if strength:
        lines.append(f"   Strength / బలం: {strength}")

    dose_line = _fmt_field(med.dose, te_label="డోస్", en_label="Dose", lang=lang)
    if dose_line:
        lines.append(dose_line)

    freq = med.frequency_raw if med.frequency_raw != "UNREADABLE" else ""
    if freq:
        freq_line = _fmt_field(freq, te_label="ఎప్పుడు", en_label="How often", lang=lang)
        if freq_line:
            lines.append(freq_line)

    food = med.food_timing if med.food_timing not in ("UNREADABLE", "") else ""
    if food:
        food_human = food.replace("_", " ")
        lines.append(f"   Food / భోజనం: {food_human}")

    instr = (med.instructions or "").strip()
    if instr:
        lines.append(f"   Note: {instr[:120]}")

    return "\n".join(lines)


def format_medicine_list_from_db(
    meds: list[Medicine],
    catalog: MedicineCatalog | None,
    *,
    lang: str = "both",
) -> list[str]:
    blocks: list[str] = []
    idx = 1
    for med in meds:
        block = format_medicine_block(med, idx, catalog, lang=lang)
        if block:
            blocks.append(block)
            idx += 1
    return blocks


def format_header_lines(rx: Prescription, *, lang: str = "both") -> list[str]:
    lines: list[str] = []
    if lang in ("te", "both"):
        lines.append("✅ చిట్టీ నుండి ఇంత మేర చదివాము")
    if lang in ("en", "both"):
        lines.append("✅ Here is what we read from your prescription")
    lines.append("")

    clinic = (rx.clinic or "").strip().rstrip(":").strip()
    if clinic:
        lines.append(f"🏥 {clinic}")

    if rx.doctor and rx.doctor != "UNREADABLE":
        if lang == "te":
            lines.append(f"👨‍⚕️ డాక్టర్: {rx.doctor}")
        elif lang == "en":
            lines.append(f"👨‍⚕️ Doctor: {rx.doctor}")
        else:
            lines.append(f"👨‍⚕️ Doctor / డాక్టర్: {rx.doctor}")

    if rx.patient_name:
        lines.append(f"👤 {rx.patient_name}")
    if rx.diagnosis:
        lines.append(f"📝 {rx.diagnosis}")
    return lines


def format_initial_prescription_reply(
    result: ExtractionResult,
    rx: Prescription,
    meds: list[Medicine],
    catalog: MedicineCatalog | None,
) -> str:
    lang = "both"
    lines = format_header_lines(rx, lang=lang)
    med_blocks = format_medicine_list_from_db(meds, catalog, lang=lang)

    if med_blocks:
        lines.append("💊 *Medicines / మందులు*")
        lines.append("")
        lines.extend(med_blocks)
    else:
        lines.append("💊 మందు పేర్లు స్పష్టంగా కనిపించలేదు.")
        lines.append("📸 Please send a clearer photo (flat, good light, full page).")
        lines.append("📸 స్పష్టమైన ఫోటో మళ్లీ పంపండి (నేరుగా, లైట్ బాగా).")

    unclear = sum(1 for m in meds if clean_display_name(m.name or "", catalog)[1] == "unclear")
    if unclear and med_blocks:
        lines.append("")
        lines.append(f"ℹ️ {unclear} line(s) were hard to read — ask by typing part of the name.")

    lines.append("")
    lines.append("*Ask next (Telugu or English):*")
    lines.append("• medicine names | మందు పేర్లు")
    lines.append("• dose for <name> | డోస్")
    lines.append("• doctor | clinic | summary")
    return "\n".join(lines)


def format_medicine_list_answer(
    rx: Prescription,
    meds: list[Medicine],
    catalog: MedicineCatalog | None,
    *,
    lang: str,
) -> str:
    blocks = format_medicine_list_from_db(meds, catalog, lang=lang)
    if not blocks:
        return (
            "Could not read medicine names clearly.\n"
            "మందు పేర్లు స్పష్టంగా కనిపించలేదు.\n\n"
            "Send a sharper photo of the prescription."
            if lang == "both"
            else (
                "Could not read medicine names clearly. Send a sharper photo."
                if lang == "en"
                else "మందు పేర్లు స్పష్టంగా కనిపించలేదు. స్పష్టమైన ఫోటో పంపండి."
            )
        )

    if lang == "te":
        head = "📋 ఈ చిట్టీలో చదివిన మందులు:\n\n"
    elif lang == "en":
        head = "📋 Medicines on this prescription:\n\n"
    else:
        head = "📋 Medicines / మందులు:\n\n"
    return head + "\n\n".join(blocks)


def format_full_summary(
    rx: Prescription,
    meds: list[Medicine],
    catalog: MedicineCatalog | None,
    *,
    lang: str,
) -> str:
    head = format_header_lines(rx, lang=lang)
    body = format_medicine_list_answer(rx, meds, catalog, lang=lang)
    return "\n".join(head) + "\n\n" + body