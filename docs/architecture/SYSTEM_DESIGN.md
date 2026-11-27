# System Design

_Phase 03 · swasthayavaani · 2026-11-27_

## Overview

A static single-page React app. **There is no server.** All logic runs in the browser:

- a **flow reducer** drives the screens;
- a **parser** turns transcripts into structured symptoms;
- a **pure triage engine** picks the tier and its reasons;
- a **speech layer** wraps the browser recognition and synthesis APIs behind an adapter interface, so tests and Demo mode can inject fake speech.

nginx in Docker serves the built files on port 3000.

```
 ┌──────────────────────────── Browser (Chrome) ─────────────────────────────┐
 │                                                                           │
 │  UI screens (React)  ◄──state──  flow reducer (domain/flow.ts)            │
 │     │  events (tap, transcript, answer)        │                          │
 │     ▼                                          ▼                          │
 │  speech/useSpeech.ts ──► SpeechAdapter    domain/parser.ts ─► symptoms    │
 │   (turn-taking, silence,  ├ webSpeech.ts  domain/triage.ts ─► tier+reasons│
 │    failure counting)      └ fake.ts       domain/yesno.ts                 │
 │     │                         (tests)     i18n/strings.ts                 │
 │     ▼                                                                     │
 │  storage/history.ts ──► localStorage (only after consent)                 │
 └─────────────┬─────────────────────────────────────────────────────────────┘
               │ audio (by the browser itself, not our code)
               ▼
        Browser vendor speech service (Google for Chrome)

 Docker: node:24-alpine (npm ci && npm run build) ──► nginx:alpine :3000 serves dist/
```

## Modules

| Path / component | Responsibility |
|---|---|
| `src/domain/symptoms.ts` | Symptom dictionary: `id`, Telugu/English labels, icon, `emergency` flag, variant strings (Telugu spellings, transliterations, English) |
| `src/domain/normalize.ts` | NFC, strip ZWJ/ZWNJ, lowercase Latin, strip punctuation, collapse whitespace |
| `src/domain/parser.ts` | `parseTranscript(text) → { symptoms, negated, duration?, severity?, uncertain[] }`: variant matching, negation window (negation word in the same clause, ≤ 3 tokens after or 1 before the symptom), duration words (ఈరోజు/today → `today`; నిన్న, రెండు/మూడు రోజులు, 2–3 days → `days2to3`; నాలుగు+/వారం/over 3 days → `over3`) and severity words |
| `src/domain/yesno.ts` | `interpretAnswer(text) → 'yes' \| 'no' \| 'unknown' \| null`, plus option matching for multi-choice questions |
| `src/domain/triage.ts` | Pure `triage(case) → { tier, reasons[] }` with ordered rules (below) |
| `src/domain/flow.ts` | Reducer + types: steps `greeting → consent → who → describe → confirm → followup(n) → result → summary`; emergency short-circuit; question skipping; failure counter |
| `src/domain/demo.ts` | 4 scripted scenarios with Telugu transcript + English subtitle |
| `src/i18n/strings.ts` | Telugu/English string table (UI + spoken lines); `t(key, lang)` |
| `src/speech/types.ts` | `SpeechAdapter` interface: `isRecognitionSupported`, `listen(lang, handlers)`, `stop()`, `speak(sentences, lang) → Promise`, `hasVoice(lang)` |
| `src/speech/webSpeech.ts` | Real adapter over SpeechRecognition / webkitSpeechRecognition and speechSynthesis (waits for `voiceschanged`, speaks one sentence per utterance) |
| `src/speech/fake.ts` | Scriptable adapter for unit/E2E tests; selected only when a test sets `window.__SV_FAKE_SPEECH__` |
| `src/speech/useSpeech.ts` | React hook: turn-taking (stop listening → speak → resume), 6 s silence timer, error → failure events, confidence check |
| `src/storage/history.ts` | Consent-gated localStorage read/write/delete; corrupt-data backup |
| `src/ui/components/*` | `Banner`, `Call108Button`, `BigButton`, `MicButton`, `TranscriptField`, `ChoiceGrid`, `SymptomChips`, `IconGrid`, `TierCard`, `WhyPanel`, `SummaryCard`, `DemoPanel`, `LanguageToggle`, `Notice` |
| `src/ui/screens/*` | One component per step |
| `src/App.tsx` | Wires reducer, speech hook, storage, language |
| `Dockerfile`, `docker-compose.yml`, `nginx.conf` | Build and serve on :3000 with SPA fallback + security headers |
| `tests/e2e/*.spec.ts` | Playwright journeys via Demo mode and the fake adapter |

## Triage rules (SIMULATED, not clinically validated)

Input: `patient`, `symptoms` (counted, non-negated), `answers` (breathing, chestOrDizzy, duration, severity, each may be `unknown`), from transcript or follow-ups.

Evaluated in order; **first match wins**. `unknown` is treated as the cautious value for that question.

1. **Emergency**, if any of:
   - an emergency symptom is present (breathing difficulty, chest pain/heaviness, fainting/unconscious, seizure, heavy bleeding, face droop, slurred speech, snake bite, poison/pesticide);
   - `breathing ∈ {yes, unknown}`;
   - `chestOrDizzy ∈ {yes, unknown}`.
2. **Urgent**, if any of:
   - `severity ∈ {severe, unknown}`;
   - `duration ∈ {over3, unknown}`;
   - vomiting or diarrhoea **and** weakness;
   - fever **and** `patient ∈ {child, pregnant}`.
3. **Non-urgent**: everything else.

Each matched condition adds a reason ID (e.g. `emergency.symptom.chest_pain`, `urgent.duration.over3`). Reasons are rendered in the Why? panel through the string table.

> **Decision for Gate 03:** treating `unknown` on breathing/chest as **Emergency** is the cautious reading of "choose the more cautious tier". It means a user who taps తెలియదు on those two questions is sent to Emergency. This is deliberate. Please confirm.

## Key flows & guarantees

- **Emergency short-circuit:** after every parse or answer, if `triage(...)` returns Emergency, the flow jumps to the result immediately and remaining questions are skipped.
- **Turn-taking:** the speech hook never has recognition active while synthesis is speaking (unit-tested with the fake adapter).
- **Determinism:** same transcript + answers → same tier and reasons (pure functions, table-driven tests including all 4 demo scenarios).
- **No silent failures:** every recognition error, permission denial, unsupported API and storage error maps to a visible `Notice`.
- **Consent:** `history.save()` is a no-op unless consent = yes. Covered by a test.
- **No outbound requests:** all assets, including the font, are bundled. Covered by a Playwright check that no non-localhost requests are made.
- **Offline:** UI and the text/tap flow work offline. Chrome recognition needs a network connection; its `network` error shows a notice plus the text fallback.

## External interfaces / API

- **We expose no API and run no server.** nginx serves static files only.
- **Third parties:** none called by our code. The browser itself sends microphone audio to its speech service when recognition is used (Chrome → Google). This is disclosed in the consent text.
- `tel:108` link (user-initiated dialer).

## Build, run & checks

```bash
npm ci                     # install exact locked deps
npm run dev                # Vite dev server at http://localhost:5173
npm run typecheck          # tsc -b --noEmit
npm run lint               # eslint .
npm test                   # vitest run (unit + component)
npm run test:e2e           # playwright test (serves the build via vite preview, Chromium)
npm run build              # tsc -b && vite build → dist/
npm run check              # typecheck && lint && test && build
docker compose up --build  # serves dist/ via nginx at http://localhost:3000
```

These are copied into `../../CLAUDE.md` → Check commands.

## Implementation milestones (Phase 04, after Gate 03)

| # | Milestone | Done when | Est. |
|---|---|---|---|
| M1 | Scaffold: Vite React TS, ESLint, Vitest, Playwright, Dockerfile, compose, nginx; placeholder greeting screen | `npm run check` green; `docker compose up --build` shows the screen on :3000 | 1–2 h |
| M2 | Domain (TDD): normalize, symptoms, parser (negation, duration, code-mix), yesno, triage, flow reducer, demo scenarios | Table-driven unit tests green, incl. all demo cases and negation | 3–4 h |
| M3 | UI with tap/text only: all screens, banner, 108, Why panel, summary, Demo panel, i18n toggle | Playwright: 4 demo journeys pass | 3–4 h |
| M4 | Speech: web adapter, fake adapter, turn-taking, silence, failure counter → icon grid, unsupported/no-voice/permission notices | Unit tests with the fake adapter; 🌐 manual check on Chrome `te-IN` | 2–3 h |
| M5 | Consent-gated history + delete; a11y pass (focus, live regions, contrast) | Tests green; manual a11y checks | 1–2 h |
| M6 | Reviews (code, TS, React, silent-failure, a11y, healthcare in parallel); README run instructions; pitch deck PDF; video shot list | Findings fixed or logged; final `npm run check` + Docker run evidence | 2–3 h |

A local commit is made after each milestone (no push, no co-author line; D-012).

## Technical risks & mitigations

| Risk | Mitigation |
|---|---|
| Chrome `te-IN` recognition missing or poor on the judge's machine | Demo mode + text/icon fallback; `en-IN` option; manual test before recording the video |
| No Telugu TTS voice on desktop | Large text + subtitles; Replay hidden; video recorded on Android Chrome if possible |
| Telugu Unicode variants break matching | NFC + ZWJ/ZWNJ stripping on both dictionary and input; tests with variant spellings |
| Negation false negatives/positives | Clause-scoped window; negated *emergency* symptoms trigger an explicit follow-up rather than being silently dropped |
| Speech APIs untestable in CI | `SpeechAdapter` interface + fake adapter; real adapter kept thin |
| Docker build fails on the evaluator's machine | Pinned base images and `npm ci`; test `docker compose up --build` from a clean clone before submitting |
| Mic permission blocked when served over plain HTTP on a LAN IP | `localhost` is a secure context; README tells evaluators to use `http://localhost:3000` |

See also: `DATABASE_SCHEMA.md`, `TECH_STACK.md`, `SECURITY_DESIGN.md`, `UI_UX_SPECIFICATION.md`, `../../DECISIONS.md`.
