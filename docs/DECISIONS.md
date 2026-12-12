# SwasthyaVaani — Engineering Decisions & Assumptions (`DECISIONS.md`)

> Records architectural decisions, scope boundaries, and assumptions for the Web-Only (PWA) Prescription extension. Items marked `[OPEN]` require user confirmation before building the relevant phase.

## Core Principles & Separation

- **D-001 — Baseline preservation:** Zero edits to any baseline unit test (`214` passing) or baseline E2E test (`tests/e2e/app.spec.ts`). `src/domain/` remains pure, deterministic, and completely isolated from prescription/LLM code.
- **D-002 — Two strictly separated safety modules:**
  - **Triage (`src/domain/`):** Deterministic rules only; never diagnoses, never names or recommends medicines, never calls an LLM; preserves `SIMULATED` and `"ఇది రోగ నిర్ధారణ కాదు"`.
  - **Prescription (`src/prescription/` + `server/`):** Reads back, confirms, schedules, and answers grounded questions strictly from the user's confirmed document. Never recommends, adjusts, or validates doses; never gives interaction/side-effect/diagnosis advice; always responds with `"please ask your doctor or pharmacist"` (and Telugu equivalent) for anything outside the confirmed document.
- **D-003 — Web-Only PWA Scope:** No Capacitor or native mobile app. Delivered as an installable PWA (Web App Manifest + Service Worker + Web Push) orchestrated via `docker compose up`.

## Backend Stack & Storage

- **D-004 — Backend framework:** **FastAPI (Python 3.12)** chosen over Node so OpenCV (`opencv-python-headless`), PDF rasterization (`pypdfium2`/`pdf2image`), PaddleOCR/Tesseract, SQLAlchemy + Alembic migrations, APScheduler, and optional local MMS-TTS run in one cohesive typed Python service without IPC hops.
- **D-005 — Database & migrations:** **SQLite** via **SQLAlchemy 2.x + Alembic** migrations (`server/alembic/`).
- **D-006 — Encrypted image storage at rest:** Original uploaded/captured prescription pages and cropped line images are encrypted at rest on disk using **Fernet (AES-128-CBC + HMAC-SHA256)** with a server-side `IMAGE_ENCRYPTION_KEY` in `server/.env` (gitignored), decrypted only in-memory for authenticated/authorized library views and immediately zeroed/deleted on `"Delete everything"`.

## Prescription Reading Pipeline & Pluggable Readers

- **D-007 — OpenCV preprocessing:** Normalize EXIF orientation, grayscale/illumination flattening (shadow & glare reduction), adaptive contrast (CLAHE), denoise, perspective/deskew correction, and quality metrics (brightness, contrast, blur/Laplacian variance, edge-clipping heuristic) producing `quality_score` (`0..1`) and specific retake flags (`"too dark"`, `"blurry"`, `"glare"`, `"cropped"`).
- **D-008 — Pluggable `PrescriptionReader` interface (R1–R4):**
  - **R1:** Gemini Vision free tier (`GEMINI_API_KEY` in `server/.env`), disabled automatically when `LOCAL_ONLY=true`.
  - **R2:** Local open-source VLM via **Ollama** (`OLLAMA_BASE_URL`, `OLLAMA_MODEL` — model selected after hardware specs & benchmark in W2).
  - **R3:** Local OCR (**PaddleOCR** or **GLM-OCR**, `[OPEN]` confirm preference/VRAM) + deterministic rule-based parser.
  - **R4:** **Tesseract** (`eng`) + deterministic rule-based parser (last-resort CPU fallback).
  - Automatic fallback chain + UI badge showing exact reader(s) used per extraction.
- **D-009 — Consensus & anti-hallucination gate:** Primary + secondary reader outputs are normalized and compared field-by-field (`doctor`, `clinic`, `date`, `patient`, and each medicine's `name`, `strength`, `form`, `dose`, `frequency`, `food_timing`, `duration_days`, `instructions`). Self-reported model confidence is ignored. Any disagreement, `"UNREADABLE"`, medicine name missing from `/data/common_medicines.json`, or plausibility anomaly flags the field. Unconfirmed flagged data cannot be saved as confirmed, read aloud as fact, queried in Q&A, or scheduled.
- **D-010 — Untrusted document & prompt-injection defense:** OCR/VLM prompts treat image text strictly as untrusted data; strict Pydantic schema rejects malformed outputs or non-JSON responses; no LLM output ever flows directly to triage, Q&A answers, or schedules.

## Read-Aloud, Telugu Strings & Q&A

- **D-011 — Template-only Telugu:** Every Telugu phrase comes from reviewed static templates tracked in `/docs/TELUGU_STRINGS.md`. Zero LLM-generated Telugu. Never speak Telugu with a non-Telugu voice.
- **D-012 — Grounded Q&A:** Deterministic rule + dialect keyword parser extracts `{intent, medicine}` first; optional small intent-only classifier (`INTENT_LLM_ENABLED=false` default, constrained to enum) and optional friendly rephrase (`REPHRASE_LLM_ENABLED=false` default, gated by strict token verifier against confirmed JSON). Out-of-scope & adversarial prompts trigger template refusal ending in `"please ask your doctor or pharmacist"`.

## Scheduling & Web Push

- **D-013 — Default meal times (user-adjustable):** Morning `08:00`, Afternoon `13:00`, Night `20:00`, Before-food `-30 min`, After-food `+30 min`, With-food `0 min`.
- **D-014 — Web Push & browser honesty:** VAPID Web Push (`pywebpush`) triggered by persistent SQLite-backed APScheduler job. UI and docs state honestly: browser notifications themselves cannot speak audio while closed; speech requires prior user gesture; iOS requires installing the PWA to Home Screen; OS background throttling/browser termination can affect delivery; in-tab fallback banner runs whenever push is denied/unsupported.

## Symptom AI Layer (`ai-server/`, `src/ai/`) — `[OPEN]` needs team agreement

These amend D-002, D-004, D-010 and D-011 for the **symptom** flow only. Prescription rules are unchanged.

- **D-015 — AI understands, rules decide (amends D-002 / D-010):** An optional AI call maps free-form Telugu descriptions onto the fixed `SymptomId` list. Its output is schema-validated (enum IDs only) and can only **add** symptoms (escalate-only merge, `src/ai/merge.ts`); the pathway is still decided by the deterministic `triage()` in `src/domain/`. `src/domain/flow.ts` imports only the pure merge function — no network code in `src/domain/`. An emergency the rules already recognise is dispatched immediately, without waiting for the AI. AI-added symptoms are tagged "AI" on the confirm screen so the user can remove them. Any AI failure falls back to the rules with a visible notice.
- **D-016 — AI explanation card (amends D-011):** With AI on, the result screen shows an extra AI-written explanation, labelled as AI-written, next to the template "why" text (which is always shown). The model never receives the transcript (only tier, reason IDs, symptom IDs and patient). A guard (`src/ai/guard.ts`, run on server and browser) rejects text that names diseases/medicines/doses or contradicts the tier; rejected text shows "not available".
- **D-017 — Separate Node AI service (alongside D-004):** The symptom AI stays in a small TypeScript service (`ai-server/`, port 8787, `/ai/*` via nginx) so it shares the validator, symptom list and guard with the browser code. FastAPI keeps `/api/*`. Without a key the service reports AI off and the app runs on its rules.
- **D-018 — Provider:** Google Gemini free tier (`gemini-3.5-flash-lite`) by default, Claude Haiku 5.5 as a one-setting switch (`ANTHROPIC_API_KEY` / `AI_PROVIDER=claude`). Free-tier inputs may be used by Google and human-reviewed, so demo only with test sentences and show an on-screen note asking users not to give personal details.
