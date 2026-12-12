import pytest
from app.parser.rules import MedicineCatalog, parse_duration, parse_food_timing, parse_frequency, parse_medicine_line


@pytest.mark.parametrize(
    ("raw", "expected_label", "expected_tpd", "is_sos", "alt", "weekly"),
    [
        ("1-0-1", "1-0-1", 2, False, False, False),
        ("0-1-0", "0-1-0", 1, False, False, False),
        ("1-1-1", "1-1-1", 3, False, False, False),
        ("0-0-1", "0-0-1", 1, False, False, False),
        ("1-0-0", "1-0-0", 1, False, False, False),
        ("0-1-1", "0-1-1", 2, False, False, False),
        ("1-1-0", "1-1-0", 2, False, False, False),
        ("1/2-0-1/2", "1/2-0-1/2", 2, False, False, False),
        ("½-0-½", "½-0-½", 2, False, False, False),
        ("1-1-1-1", "1-1-1-1", 4, False, False, False),
        ("2-0-2", "2-0-2", 2, False, False, False),
        ("OD", "OD", 1, False, False, False),
        ("O.D", "OD", 1, False, False, False),
        ("once daily", "OD", 1, False, False, False),
        ("once a day", "OD", 1, False, False, False),
        ("BD", "BD", 2, False, False, False),
        ("BID", "BD", 2, False, False, False),
        ("twice daily", "BD", 2, False, False, False),
        ("morning and night", "BD", 2, False, False, False),
        ("TDS", "TDS", 3, False, False, False),
        ("TID", "TDS", 3, False, False, False),
        ("thrice daily", "TDS", 3, False, False, False),
        ("3 times a day", "TDS", 3, False, False, False),
        ("QID", "QID", 4, False, False, False),
        ("4 times a day", "QID", 4, False, False, False),
        ("HS", "HS", 1, False, False, False),
        ("QHS", "HS", 1, False, False, False),
        ("at bedtime", "HS", 1, False, False, False),
        ("SOS", "SOS", 0, True, False, False),
        ("PRN", "SOS", 0, True, False, False),
        ("as needed", "SOS", 0, True, False, False),
        ("alternate days", "alternate_days", 0.5, False, True, False),
        ("every other day", "alternate_days", 0.5, False, True, False),
        ("EOD", "alternate_days", 0.5, False, True, False),
        ("weekly", "weekly", pytest.approx(1 / 7), False, False, True),
        ("once a week", "weekly", pytest.approx(1 / 7), False, False, True),
        ("morning-afternoon-night", "1-1-1", 3, False, False, False),
        ("Q6H", "Q6H", 4, False, False, False),
        ("Q8H", "Q8H", 3, False, False, False),
        ("Q12H", "Q12H", 2, False, False, False),
        ("40mg x 3d, 20mg x 3d, 10mg x 3d", "tapering", 1, False, False, False),
    ],
)
def test_40_plus_frequency_notations(raw, expected_label, expected_tpd, is_sos, alt, weekly) -> None:
    parsed = parse_frequency(raw)
    assert parsed.normalized_label == expected_label
    assert parsed.times_per_day == expected_tpd
    assert parsed.is_sos is is_sos
    assert parsed.alternate_days is alt
    assert parsed.weekly is weekly


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("x 5 days", 5),
        ("for 1 week", 7),
        ("for 2 weeks", 14),
        ("x 1 month", 30),
        ("10/7", 10),
        ("till finished", "till_finished"),
        ("ongoing", "ongoing"),
        ("40mg x 3d, 20mg x 3d, 10mg x 3d", 9),
    ],
)
def test_duration_notations(raw, expected) -> None:
    assert parse_duration(raw) == expected


def test_food_timing_and_full_medicine_line_parsing() -> None:
    assert parse_food_timing("before food") == "before_food"
    assert parse_food_timing("PC") == "after_food"
    assert parse_food_timing("with meal") == "with_food"
    assert parse_food_timing("భోజనం తర్వాత") == "after_food"

    m = parse_medicine_line("1. Tab. Augmentin 625mg 1-0-1 after food x 5 days")
    assert m["name"] == "Augmentin"
    assert m["strength"] == "625mg"
    assert m["form"] == "Tab"
    assert m["frequency"] == "1-0-1"
    assert m["food_timing"] == "after_food"
    assert m["duration_days"] == 5


def test_common_medicines_catalog_size_and_fuzzy_suggestions() -> None:
    cat = MedicineCatalog()
    assert len(cat.entries) >= 280
    assert cat.find_exact("Paracetamol") is not None
    assert cat.find_exact("Dolo 650") is not None
    sugg = cat.suggest("Paracetmol")
    assert "Paracetamol" in sugg
