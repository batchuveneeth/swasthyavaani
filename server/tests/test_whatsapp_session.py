from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db.models import Base, Medicine, Prescription
from app.parser.rules import MedicineCatalog
from app.whatsapp.session import answer_from_prescription


def test_medicine_name_question_lists_meds() -> None:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add(
            Prescription(
                id="rx_test1",
                doctor="Dr. A",
                clinic="VOOPIRI",
                status="draft_unconfirmed",
            )
        )
        db.add(
            Medicine(
                id="m1",
                prescription_id="rx_test1",
                name="Paracetamol",
                strength="500mg",
                form="Tab",
                dose="1-0-1",
                frequency_raw="BD",
                food_timing="after_food",
                duration_days="5",
            )
        )
        db.commit()
        catalog = MedicineCatalog()
        out = answer_from_prescription(db, "rx_test1", "మందు పేరు", catalog)
        assert "Paracetamol" in out
        assert "మందులు" in out or "చిట్టీలో" in out