# స్వాస్థ్యవాణి · SwasthyaVaani

**Speak in Telugu. Hear one clear next step.**

A voice-first health guidance and prescription helper for elderly Telugu speakers who cannot type or read English. Built for the Scaler × Wispr Flow voice hackathon, *India Runs on Voice*.

> ⚠️ **Prototype, not medical advice.** The triage rules are **simulated** and have not been reviewed by doctors. The app never diagnoses, never changes a dose and never recommends a medicine. In an emergency in India, call **108**.

| Two choices | One next step | Check the reading | What each medicine is for | Ask questions |
|---|---|---|---|---|
| ![Home](docs/screenshots/1-home.png) | ![Emergency](docs/screenshots/2-next-step.png) | ![Review](docs/screenshots/3-check.png) | ![Medicines](docs/screenshots/4-medicines.png) | ![Questions](docs/screenshots/5-questions.png) |

## What it does

**1. "I feel unwell"**
- The person describes the problem in Telugu, or Telugu mixed with English.
- The app repeats what it heard, asks a few short questions, then gives one answer: **emergency, urgent or non-urgent**.
- The 108 button is on every screen.

**2. "Read my prescription"**
- **Photo:** take one by saying "ఫోటో", or say "అప్‌లోడ్" to choose a saved one (this usually needs one touch).
- **Check:** doubtful medicine names are flagged. Nothing is saved until the person confirms.
- **Listen:** hear when to take each medicine and what it is usually given for.
- **Ask:** ask questions by voice and hear the answer.
- **Remember:** get medicine reminders, and keep or delete saved prescriptions.

Every step also works by touch. On a laptop, the app appears in a phone-sized view.

## How it works

```text
Health check:   voice → browser speech-to-text → our rules (safety floor) + Gemini → spoken answer
Prescription:   photo → image clean-up → Gemini or on-server reader → person confirms → read aloud, questions, reminders
```

- **Rules set the safety floor.** Gemini understands everyday speech and can make a result more serious, but never less serious than the rules.
- **Every cloud service has a fallback:**

| If this fails | The app uses |
|---|---|
| Gemini, for symptoms | Our fixed rules, on the same screens |
| Gemini, for prescription photos | RapidOCR on our own server, or Tesseract where it is installed |
| Sarvam AI voice | The device's own voice, if it has one for the language |

**What we built ourselves:** the triage rules and Telugu-English symptom dictionary, medicine checks against a 448-name list, the usual-uses table, the voice turn-taking engine, and the consent and reminder flows.

**Built with:** React 19, TypeScript and Vite · FastAPI, SQLite and OpenCV · Google Gemini · Sarvam AI · browser speech recognition.

## Run it

You need **Node.js**, **Python 3.12** and **Google Chrome**.

**1. Backend**
```bash
cd server
python3.12 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # then edit it, see "Keys" below
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

**2. App**, in a second terminal from the project folder
```bash
npm ci
npm run dev                        # open http://localhost:5173 in Chrome
```

**Or use Docker:** create `server/.env` as above, run `docker compose up --build`, and open http://localhost:3000.

### Keys (all optional, in `server/.env`)

| Setting | What it does |
|---|---|
| `GEMINI_API_KEY` | Understands everyday speech, reads photos and answers questions. [Get a key](https://aistudio.google.com/apikey) |
| `SARVAM_API_KEY` | Natural Telugu voice. [Sign up](https://indus.sarvam.ai) |
| `LOCAL_ONLY` | Set to `false` to allow the Sarvam voice, and Gemini for prescription photos and questions. The default, `true`, turns these off. Health-check AI is separate: turn it off with `TRIAGE_AI_PROVIDER=off` |
| `IMAGE_ENCRYPTION_KEY` | Encrypts saved photos. If empty, a key is created on the server for development. Set your own for real use |

Restart the backend after changing `.env`. Keys stay on the server and never reach the browser. **Never commit `server/.env`.**

**No keys or internet?** Tap **డెమో (Demo)** in the app for a sample prescription that works offline.

## What we measured

Run on 13 December 2026 with 56 typed test sentences that **we wrote ourselves**. This is not a clinical test.

| | Rules only | AI + rules |
|---|---|---|
| Correct pathway | 46% (26/56) | **84%** (47/56) |
| Emergencies caught | 31% (8/26) | **88%** (23/26) |

**Three emergencies were still missed.** That is why review by doctors and a supervised pilot must come before real use. Six AI calls failed during the run and fell back to the rules. Run it yourself with `npm run eval` while the backend is running.

## Privacy

- The app asks before saving a prescription, and before sending a photo or question to Gemini.
- Prescription text goes to Sarvam AI for reading aloud only after the person agrees.
- Saved photos are encrypted, and a prescription can be deleted at any time.
- **Health-check text goes to Gemini and Sarvam AI without a separate consent step yet.** Chrome may also send microphone audio to Google to recognise speech.
- Free AI plans may use what is sent to them. **Use test data only, never real patient details.**

## Known limits

- The triage rules and the medicine-use table have not been checked by a doctor or pharmacist.
- Not yet tested with elderly users, rural accents, background noise or real doctors' handwriting.
- Works best in Chrome with internet. Telugu and English only.
- Reminders depend on the phone and browser, and may not arrive on every device.

## Tests

```bash
npm run check                      # types, lint, unit tests and build
npm run test:e2e                   # browser tests (first time: npx playwright install chromium)
cd server && python -m pytest      # backend tests, with .venv active
```

## More

- [Final presentation](docs/hackathon/SwasthyaVaani-Final.pdf) · [Demo script](docs/DEMO_SCRIPT.md)
- [Architecture](docs/ARCHITECTURE.md) · [Design decisions](docs/DECISIONS.md) · [API](docs/openapi.json)
- [Clinical safety checklist](docs/CLINICAL_SAFETY_CHECKLIST.md) · [Medicine list review](docs/MEDICINE_REVIEW.md) · [Prescription reader benchmark](docs/BENCHMARK_REPORT.md)
