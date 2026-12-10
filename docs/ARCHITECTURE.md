# SwasthyaVaani — System Architecture (`ARCHITECTURE.md`)

```text
+----------------------------------------------------------------------------+
|                    SwasthyaVaani Web PWA (React 19 + TS + Vite)            |
|          Service Worker (App Shell Cache + VAPID Web Push + Actions)       |
|                                                                            |
|  Unified Input Layer (Voice <-> Text <-> Tap parity at every step)         |
|  Output Parity (Large readable text + "Read aloud" button on all cards)    |
|                                                                            |
|  +----------------------------------+   +--------------------------------+ |
|  | Module A: Triage (Deterministic) |   | Module B: Prescription & Care  | |
|  | - src/domain/ (pure rules)       |   | - Capture (Camera + Multi-PDF) | |
|  | - Zero LLM, never names meds     |   | - Side-by-Side Crop Review     | |
|  | - "ఇది రోగ నిర్ధారణ కాదు"       |   | - Reviewed Telugu Read-Aloud   | |
|  | - SIMULATED rules & PHCs         |   | - Grounded Q&A + Refusals      | |
|  +----------------------------------+   | - Meal-time Schedule & Push    | |
|                                         | - Library, Export, Full Wipe   | |
|                                         +---------------+----------------+ |
+---------------------------------------------------------|------------------+
                                                          | Same-origin /api/*
                                                          v
+----------------------------------------------------------------------------+
|                 FastAPI Backend (Python + SQLite + Alembic)                |
|                                                                            |
|  Upload Validator -> OpenCV Preprocessor (Deskew, CLAHE, Glare, Quality)   |
|         |                                                                  |
|         v                                                                  |
|  Pluggable PrescriptionReader (LOCAL_ONLY toggle + Automatic Fallback)     |
|    R1: Gemini Vision (free tier, server GEMINI_API_KEY)                    |
|    R2: Local VLM via Ollama (OLLAMA_MODEL)                                 |
|    R3: PaddleOCR + Rule-Based Parser (40+ notations)                       |
|    R4: Tesseract + Rule-Based Parser                                       |
|         |                                                                  |
|         v                                                                  |
|  Consensus & Plausibility Checker + /data/common_medicines.json (448 meds) |
|         |                                                                  |
|         v                                                                  |
|  Fernet Encrypted Image Store + SQLite (Confirmed Data + APScheduler Push) |
+----------------------------------------------------------------------------+
```

## Honest Web Push & Browser Speech Limitations
- **Notifications cannot speak:** Browser push notifications display Telugu/English text and action buttons (`Taken`, `Remind in 15 min`, `Skip`). Speech occurs only after tapping the notification to open/focus the app.
- **User gesture requirement:** Browsers require a prior user tap before `speechSynthesis` plays automatically (`audioBlocked` banner handles blocked autoplay).
- **iOS PWA requirement:** Web Push on iOS requires Safari 16.4+ **Add to Home Screen** (installed PWA).
- **Delivery guarantee:** Background push delivery depends on browser/OS power management and push service availability; an in-tab fallback banner operates whenever push is denied or unsupported.
- **Telugu TTS availability:** Telugu text is never spoken with a non-Telugu voice; when no `te-IN` voice exists, large readable text and a clear notice are shown.
