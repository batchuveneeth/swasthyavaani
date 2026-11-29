# Implementation Report (Phase 04)

_swasthayavaani · 2026-11-27_

## What was built

A static React 19 + TypeScript 6 + Vite 8 single-page app, served by nginx in Docker on port 3000. There is no backend and no keys. It implements the hackathon prompt (`docs/product/HACKATHON_PROMPT.md`) and the PRD Must/Should scope.

| Area | Delivered |
|---|---|
| Voice flow | Greeting + consent → who → describe (live transcript) → confirm (read-back + removable chips) → clarify pain location → up to 4 follow-ups → result + Why panel + summary |
| Speech | Web Speech API (`te-IN`, `en-IN` in English mode) behind a `SpeechAdapter`. `VoiceController` handles turn-taking (never listens while speaking), a mic start timeout, 6 s silence detection, and error mapping |
| Understanding | Telugu/English dictionary of 30 symptoms, with dialect spellings, transliterations and code-mixing. Clause-scoped, adjacent-word negation. Duration and severity extraction |
| Triage | Deterministic, ordered, SIMULATED rules (`src/domain/triage.ts`); "don't know" counts as cautious; emergency short-circuit. Later SIMULATED additions (D-019): blood in vomit, throat swelling, sudden severe headache, fever + stiff neck, high BP combinations, fever + rash, dehydration risk and elderly injury |
| Failures | Noise, silence ×2, 3 failures → icon grid, low confidence, unsupported browser, mic blocked, network, blocked audio, no Telugu voice: each has a visible (and spoken) message |
| Demo | 5 scripted scenarios with English subtitles (including blood in vomit); English UI toggle |
| Privacy | localStorage only after consent; no transcripts stored; Delete my data; no outbound requests from app code |
| Delivery | `docker compose up --build` → http://localhost:3000; README run instructions |

Size: **3,433 lines** of non-test source in `src/`, plus **1,217 lines** of tests (960 unit, 257 e2e). Commits: M1 `ba4e230`, M2 `d1902ce`, M3–M5 `7ccda17`, review fixes `02f7330`, UI polish `41ee9bc`, rule expansion in this commit.

## Checks (actual results, 2026-11-29)

| Command | Result |
|---|---|
| `npm run check` (typecheck + lint + unit tests + build) | ✅ 9 test files, **214 tests passed**; lint clean; build OK |
| `npm run test:e2e` | ✅ **18 passed** (Chromium, fake speech adapter) |
| `docker compose up --build` + `curl` | ✅ HTTP 200 on :3000; CSP, Permissions-Policy and `Cache-Control: no-cache` on `index.html`; security headers on assets |
| `grep __SV_FAKE_SPEECH__ dist/assets/*.js` (production build) | ✅ absent |

## Reviews (M6, run in parallel)

Reviewers: `ecc:code-reviewer`, `ecc:react-reviewer`, `ecc:silent-failure-hunter`, `ecc:healthcare-reviewer`. Every finding was checked against the code before acting on it.

| Finding (summary) | Source | Outcome |
|---|---|---|
| Loose Telugu/English negation dropped real emergencies ("రక్తస్రావం ఆగడం లేదు", "లేదా", "ఆకలి లేదు", "never had … like this") | healthcare, code | **Fixed** (D-015) + regression tests |
| "ఊపిరి ఆడటం లేదు" answered to the breathing question was read as "no" | code | **Fixed**: `interpretRedFlagAnswer` + tests + e2e |
| Missing phrasings: heart attack, unconscious, stroke, self-harm | healthcare | **Fixed** (D-016), Tele-MANAS 14416 |
| Severity pre-filled from unrelated words ("my little son") | code, healthcare | **Fixed**: severity only next to a symptom |
| Under-triage gaps: pregnancy, child GI, injury, elderly fever | healthcare | **Fixed** (D-017), SIMULATED |
| "సాధారణం" reads as a diagnosis; Non-urgent reason inaccurate; short warning list | healthcare | **Fixed** |
| One network error hid the mic for the whole session | silent-failure, React | **Fixed** + e2e |
| Second silence still said "I'm listening" | silent-failure | **Fixed**: new "tap an option" notice + e2e |
| Speech blocked before the first tap was silently ignored | silent-failure | **Fixed**: blocked detection + Listen button + e2e |
| Silence timer ran during the mic permission prompt; interim speech discarded; unknown errors shown as "noise"; delete failure shown as "save failed" | silent-failure | **Fixed** + tests |
| Focus not moved between follow-up questions; textarea `aria-live`; duplicate live region; demo dialog not modal | React | **Fixed** (`key`, `inert`, focus restore) |
| Typing while auto-listening; stale voice state on language toggle; listening-state race | React | **Fixed** |
| Misheard emergency stayed in history; history backup could throw or pile up | code, silent-failure | **Fixed** + tests |
| `index.html` cached with immutable assets | code | **Fixed** (nginx) |
| Test hook in production bundle | code | **Fixed** (D-018) |
| Result screen auto-listens | code | **Not applicable**: already removed before the review (reviewer read an earlier state) |

## Known issues / not done

- **Not tested on real devices:** Telugu recognition accuracy and the Telugu TTS voice. They need a manual check on the demo phone (Android Chrome). Headless tests use a fake adapter.
- The triage rules and Telugu copy have **not been reviewed by a clinician or a native-speaker proofreader**.
- The CSP has not yet been checked against real Chrome speech recognition (Phase 05).
- Demo dialog: the background is `inert`, but there is no explicit focus trap inside the dialog.
- No live hosted link (optional; the owner chose not to set one up).
