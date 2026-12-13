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

## Symptom AI and Simplified UI (`server/app/triage_ai/`, `src/ai/`) — `[OPEN]` needs team agreement

D-015 to D-018 amend D-002, D-010 and D-011 for the **symptom** flow. D-019 and D-020 cover the whole app.

- **D-015 — AI answers, rules are the floor (amends D-002 / D-010):** When the backend AI is available it maps free-form Telugu onto the fixed `SymptomId` list (it can only add symptoms) and, after the questions, chooses the pathway. The final pathway is the more urgent of the AI's and `triage()`'s, enforced in both the backend (`service.py`) and the reducer (`AI_ASSESSMENT`). An emergency the rules recognise is shown at once, without waiting for the AI. No network code in `src/domain/`.
- **D-016 — One UI for both (amends D-011):** AI guidance appears in the normal result banner; there is no AI-specific component or label. The AI receives the user's words, symptoms and answers, and gives guidance only, never a cause. A guard (backend and browser) rejects text that names diseases, medicines or doses, reassures falsely, or omits 108 in an emergency; the app's fixed text is used instead. On any AI failure the rules answer silently on the same screens.
- **D-017 — AI inside FastAPI (per D-004):** Routes are `/api/triage/{status,understand,assess}`. The browser talks only to the backend. `symptoms.json` mirrors `src/domain/symptoms.ts`; `src/ai/catalogue.test.ts` fails if they differ.
- **D-018 — Provider:** Google Gemini free tier (`gemini-3.5-flash-lite`) by default, Claude Haiku 5.5 as a one-setting switch. Free-tier inputs may be human-reviewed, so demo only with test sentences. Transcripts are never logged or stored.
- **D-019 — Two features, for elderly users:** The app offers symptom help and prescription reading (with reminders). Removed from UI and code: settings, library/uploads, Q&A (D-012), metrics, privacy export, the save-my-details question and symptom history, and the simulated PHC list. `DELETE /api/privacy/all` stays in the API as a data-wipe safeguard, without a button. Each screen asks one thing. D-013 meal times are fixed defaults.
- **D-020 — Never guess a schedule:** An unreadable frequency or dose is said to be unreadable or left out, and gets no reminder. A corrected frequency is re-parsed with the backend's rules (`src/prescription/frequency.ts`).
- **D-021 — Gemini reads first when allowed:** If the user agrees (tick box or a spoken "yes") and `LOCAL_ONLY=false`, Gemini reads the photo and the main local reader cross-checks it. Otherwise, or if Gemini fails, the two local readers check each other. A medicine only one reader saw is always kept and flagged.
- **D-022 — Voice-led prescriptions:** Every prescription screen speaks, listens and moves on; after two unclear answers it points to the buttons. A timing corrected by voice is read back before it is accepted. "Not yet" and "not taken" are never recorded as taken. In-app reminders need the app to stay open.
- **D-023 — Phone view on laptops:** On a wide screen with a mouse, the live app runs in a same-origin iframe at phone size on a plain dark background (`src/showcase/`). Phones get the app full screen. nginx therefore allows framing by our own site only (`frame-ancestors 'self'`); other sites still cannot embed it.
- **D-024 — Consent before storing:** No prescription photo can be added until the user agrees (tap or voice) to keeping it in the app. The server refuses an upload without that agreement and records it (`consents` table). Reading with Gemini and asking Gemini remain separate, optional permissions.
- **D-025 — Library and deletion:** Saved prescriptions are listed with their photo and can be deleted one at a time; deletion removes photo files, medicines, reminders and the consent record. Going back from an unchecked reading deletes it. There are no user accounts: everyone who can reach one server sees the same library, so it must not be hosted publicly with real prescriptions.
- **D-026 — Prescription questions:** Timing, food and duration questions are answered in the app from the checked medicines. Stopping, changing or missing doses, pregnancy, alcohol and allergies always go to "ask your doctor"; emergency words show 108. Only other questions go to Gemini, after permission, without names or the photo, and its answers are checked for amounts not on the prescription and for treatment changes.
- **D-027 — Back everywhere:** Every screen after the first has the same Back button, and the phone's own Back button does the same thing.
- **D-028 — What a medicine is for:** After reading each medicine the app says what it is usually given for, from a fixed table of common names (`src/prescription/uses.ts`, exact names only, unknown ones say "ask your doctor"). It does not infer an illness from the medicines: one medicine treats many problems. It reads out the problem only when the doctor wrote it. The table is a draft and needs a doctor's or pharmacist's review.
- **D-029 — One voice at a time:** The browser has one speaker and one mic, so only one screen may use them. A screen that starts speaking silences the previous one, and leaving a screen closes its mic. There is a short gap between mic and speech so first and last words are not clipped.
- **D-030 — Sarvam AI voice:** With `SARVAM_API_KEY` set and `LOCAL_ONLY=false`, speech uses Sarvam (Bulbul v4 Flash) through our server, so the key never reaches the browser. If it fails or takes over 7 s, the device voice speaks instead. Prescription details are sent only after the consent that names Sarvam; audio is cached in memory, never on disk.
- **D-031 — Upload by voice needs one touch:** Browsers open the photo picker only after a touch, never from speech. Saying "upload" turns the whole screen into one button. A question asked on an opened prescription, or on the list (newest prescription), goes straight to the question screen and is answered aloud.
