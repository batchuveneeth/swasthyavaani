# స్వాస్థ్యవాణి · SwasthyaVaani

**A Telugu voice-first health guidance prototype.** People describe their symptoms by speaking Telugu, even mixed with English ("నాకు fever గా ఉంది"). The app asks up to four short spoken questions and sends them to one of three pathways:

- 🚨 **Emergency:** call 108;
- ⚠️ **Urgent:** see a PHC doctor soon;
- ✅ **Non-urgent:** rest and watch for warning signs.

> ⚠️ **Prototype – not medical advice.** All triage rules and health-centre data are **SIMULATED**, not clinically validated. The app **never diagnoses** and never names medicines. In an emergency, call **108**.

## Run it (one command, no keys)

```bash
docker compose up --build
```

Then open **http://localhost:3000**. No `.env`, no API keys and no accounts are needed. The app makes no network requests of its own.

> Use `localhost`, not a LAN IP. Browsers only allow the microphone on `localhost` or HTTPS.

### Without Docker

```bash
npm ci
npm run dev        # http://localhost:5173
```

Requires Node 20.19+ or 22.12+ (tested on Node 24).

## Try it

- **By voice (best on Chrome for Android or desktop):** tap 🎤 మాట్లాడండి and answer in Telugu. After the first tap, the app listens automatically after each question.
- **Without a microphone or Telugu:** tap **🎬 డెమో / Demo**. It has four scripted scenarios with English subtitles: Emergency, Urgent, Non-urgent, and a negation check ("జ్వరం ఉంది కానీ ఛాతీ నొప్పి లేదు", "fever but no chest pain"). Switch the UI to English with the **English** button.
- **By typing or tapping:** every voice step also has buttons, a text box, and an icon grid.
- **Guided start:** the welcome screen shows what you get (one next step, why, 108) and a large demo entry; speech failures offer a **Retry** button; Emergency/Urgent results include a short "before you go" checklist. Layouts adapt to phone, tablet and desktop.

### When things go wrong

| Situation | What the app does |
|---|---|
| Noise, empty result or recognition error | Says "శబ్దం ఎక్కువగా ఉంది, నిశ్శబ్ద ప్రదేశంలో మళ్లీ చెప్పండి" and offers Retry |
| Silence for 6 seconds | Says "చెప్పండి, నేను వింటున్నాను" once; after a second silence, shows tap options |
| 3 failures in a row / not understood | Shows an icon grid (fever, headache, cough, …) plus a text box |
| Misheard input | Always reads back what it understood and asks "సరేనా?"; chips can be removed; an emergency heard by mistake can be undone with "నేను అలా చెప్పలేదు" |
| "No chest pain" | Negation is detected: the symptom is not counted, and the app asks the chest question explicitly |
| Low confidence (< 0.6) | Asks the user to check before using the result |
| Browser without speech recognition / mic blocked / offline | Shows a clear message and switches to text and tap input |
| No Telugu voice on the device | Shows large text instead of speaking (never reads Telugu with an English voice) |
| "Don't know" to any question | Treated as the more cautious answer (shown in the Why panel) |

## How it works

```
Voice → Web Speech API (te-IN / en-IN) → transcript → parser (dictionary + dialect variants
+ code-mixing + negation + duration/severity) → confirm → follow-up questions →
ordered SIMULATED rules (Emergency → Urgent → Non-urgent) → spoken guidance + "Why?" panel
```

- **No backend.** A static React app served by nginx. Speech uses the browser's built-in recognition and speech synthesis.
- **Transparent, deterministic rules.** No LLM decides the pathway; every result shows *why*. Red flags include breathing/chest signs, stroke signs, blood in vomit, throat swelling, sudden severe headache and fever with a stiff neck; Urgent combinations cover dehydration, high BP, fever with a rash, pregnancy, children, injuries and elderly users. All rules remain SIMULATED, not clinically validated.
- **Privacy.** History is saved in `localStorage` only after consent, raw transcripts are never stored, and **Delete my data** removes everything.

| Path | What |
|---|---|
| `src/domain/` | Symptom dictionary, parser, answer interpretation, triage rules, flow state machine (pure TypeScript, unit-tested) |
| `src/speech/` | Speech adapter (browser / fake for tests) and `VoiceController` (turn-taking, silence, errors) |
| `src/storage/` | Consent-gated history |
| `src/i18n/` | All Telugu/English strings |
| `src/ui/`, `src/App.tsx` | Screens and wiring |
| `tests/e2e/` | Playwright journeys |

## Checks

```bash
npm run check      # type check + lint + unit tests + build
npm run test:e2e   # Playwright end-to-end journeys (Chromium)
```

## Project docs

- **How we work:** `CLAUDE.md` (8-phase, approval-gated lifecycle)
- **Where we are:** `ROADMAP.md`
- **Docs index:** `docs/README.md` (discovery, PRD, architecture, hackathon prompt, impact)
- **Why things are the way they are:** `DECISIONS.md`
