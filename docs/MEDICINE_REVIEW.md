# Common Medicines List Review Sheet (`MEDICINE_REVIEW.md`)

This document tracks `/data/common_medicines.json` (~300 common Indian outpatient medicines + brand aliases, standard forms, typical strengths, and plausible course bounds).

- **Purpose:** Used ONLY for:
  1. Flagging unknown medicine names during consensus review (`unknown_medicine`).
  2. Fuzzy name suggestions shown to the user as **suggestions only** (never auto-applied).
  3. Plausibility flags (e.g., unusual form/strength/duration) asking the user to *"confirm with your doctor"*.
- **Safety boundary:** This list is NOT a formulary for prescribing, validating safety, or checking interactions.

## Human Review Checklist
- [ ] Verify brand-to-generic mappings (e.g., `Pan-D`, `Augmentin 625`, `Zerodol-SP`, `Montair LC`).
- [ ] Confirm `max_plausible_days` bounds (acute antibiotics <= 14–21d vs. chronic BP/diabetes <= 365d).
- [ ] Add any regional Telugu-belt common brand names missing from the ~300-entry seed.
- [ ] Flip `"reviewed_by_human": true` in `/data/common_medicines.json` once signed off.
