from app.parser.rules import MedicineCatalog
from app.whatsapp.display import clean_display_name, detect_reply_lang


def test_clean_display_name_fuzzy_duolin() -> None:
    catalog = MedicineCatalog()
    name, confidence = clean_display_name("')) \\mor 'Duolin @", catalog)
    assert name == "Duolin"
    assert confidence in ("high", "guess")


def test_detect_reply_lang() -> None:
    assert detect_reply_lang("మందు పేరు") == "te"
    assert detect_reply_lang("medicine names") == "en"
    assert detect_reply_lang("ok") == "both"