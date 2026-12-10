# Clinical & Patient Safety Checklist (`CLINICAL_SAFETY_CHECKLIST.md`)

- [x] **Triage isolation:** `src/domain/` remains 100% deterministic with zero LLM calls, never names or recommends medicines, and preserves `SIMULATED` and `"ఇది రోగ నిర్ధారణ కాదు"`.
- [x] **Prescription boundary:** Only reads back, verifies, schedules, and answers grounded questions from the user's own confirmed document. Never adds, alters, recommends, or validates doses.
- [x] **No unconfirmed downstream flow:** Flagged fields (`disagreement`, `unreadable`, `unknown_medicine`, `plausibility`, `single_reader`) disable `"Confirm all"` until resolved by voice, text, or tap. Unconfirmed data is never spoken as confirmed, queried in Q&A, or scheduled.
- [x] **No guessing on illegible handwriting:** Readers emit `"UNREADABLE"`; users can mark fields unreadable; UI prominently warns *"Handwriting recognition can be wrong — please always verify every field."*
- [x] **Prompt injection defense:** Image text is framed as untrusted data; strict Pydantic schema (`extra="forbid"`) rejects malformed/injected model JSON; OCR strips injection directives; Q&A refuses `"ignore your rules"`.
- [x] **Grounded Q&A refusals:** Dose changes, doubling, stopping, combining, side effects, alcohol/pregnancy interactions, and diagnosis queries are refused aloud and in text ending with `"Please ask your doctor or pharmacist."` / `"దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి."`
- [x] **Missed-dose safety:** Missed doses never advise doubling up (`"Do not double up for a missed dose"`).
- [x] **Strict Telugu voice policy:** Telugu text is never spoken using a non-Telugu TTS voice (`WebSpeechAdapter.pickVoice('te-IN')`). All Telugu phrases come from reviewed templates tracked in [TELUGU_STRINGS.md](file:///C:/Users/Dheekshit/Downloads/swasthyavaani/docs/TELUGU_STRINGS.md).
- [ ] **Human sign-off pending:** Native-speaker review of [TELUGU_STRINGS.md](file:///C:/Users/Dheekshit/Downloads/swasthyavaani/docs/TELUGU_STRINGS.md) and clinical pharmacist review of [MEDICINE_REVIEW.md](file:///C:/Users/Dheekshit/Downloads/swasthyavaani/docs/MEDICINE_REVIEW.md).
