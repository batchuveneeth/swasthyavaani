# స్వాస్థ్యవాణి · SwasthyaVaani

**Telugu voice-first health guidance & prescription companion PWA.**

> ⚠️ **Prototype – not medical advice.** Triage rules are **SIMULATED** (`ఇది రోగ నిర్ధారణ కాదు`). The prescription helper only reads back, verifies and schedules medicines from your own document—it never diagnoses, changes doses, or recommends medicines.

## Run Everything (Docker Compose)

```bash
cp server/.env.example server/.env   # optional: add GEMINI_API_KEY & VAPID keys
docker compose up --build
```
Open **http://localhost:3000** (Frontend PWA + nginx `/api/` reverse proxy → FastAPI + SQLite + OpenCV + Tesseract).

## Run Locally (Dev Mode)

### 1. Backend (FastAPI + SQLite + OpenCV)
```bash
cd server
python -m venv .venv
.venv\Scripts\activate      # Windows (or source .venv/bin/activate on Linux/macOS)
pip install -r requirements.txt
alembic upgrade head
python scripts/seed_demo.py # optional seed prescription
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite PWA)
```bash
npm ci
npm run dev                 # http://localhost:5173 (proxies /api -> localhost:8000)
```

## Pluggable Prescription Readers (`server/.env`)
- `LOCAL_ONLY=true` disables all cloud readers.
- **R1** `gemini` (Gemini Vision free tier, `GEMINI_API_KEY` server-side only)
- **R2** `ollama` (Local VLM via `OLLAMA_BASE_URL` & `OLLAMA_MODEL`)
- **R3** `paddle` (PaddleOCR + deterministic 40+ rule parser)
- **R4** `tesseract` (Tesseract OCR + rule parser fallback)

## Symptom AI (inside the backend, `server/app/triage_ai/`)
When the backend is running with a key, the AI understands everyday Telugu, decides the pathway and writes the guidance. The fixed rules are a floor it can never go below. If the AI or backend is unavailable, the rules answer on the same screens.

Add `GEMINI_API_KEY` to `server/.env` (free: aistudio.google.com/apikey; never commit it) and restart the backend. Check with `curl localhost:8000/api/triage/status`.
```bash
npm run eval                # accuracy report against the running backend → eval/results/latest.md
```
- Free-tier Gemini inputs may be reviewed by Google: demo with test sentences only.
- `TRIAGE_AI_PROVIDER=off` turns it off. `TRIAGE_AI_PROVIDER=claude` uses Claude Haiku 5.5 (needs `ANTHROPIC_API_KEY` and `pip install anthropic`).
- It is independent of `LOCAL_ONLY`, which controls only the prescription readers. See D-015–D-019 in `docs/DECISIONS.md`.

## Verification Commands
```bash
npm run check               # typecheck + lint + unit tests + Vite build
npm run test:e2e            # Playwright E2E suite (symptom flow, AI, prescription, reminders)
cd server && pytest -v      # Backend unit, OpenCV, consensus, scheduler & security tests
```

## Key Docs
- [Architecture](docs/ARCHITECTURE.md) · [OpenAPI](docs/openapi.json) · [Decisions](docs/DECISIONS.md)
- [Benchmark Report](docs/BENCHMARK_REPORT.md) · [Clinical Safety Checklist](docs/CLINICAL_SAFETY_CHECKLIST.md)
- [Telugu Strings Review](docs/TELUGU_STRINGS.md) · [Medicine Review](docs/MEDICINE_REVIEW.md)
- [Demo Script](docs/DEMO_SCRIPT.md) · [Manual Browser Checklist](docs/MANUAL_BROWSER_CHECKLIST.md)
