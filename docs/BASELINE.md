# SwasthyaVaani — Baseline Assessment (`BASELINE.md`)

**Date:** 2026-12-10  
**Repo:** `c:\Users\Dheekshit\Downloads\swasthyavaani` (`main` @ `ab1420a`)  
**Target Scope:** Web-only installable PWA extending SwasthyaVaani with a full Prescription module (deterministic Telugu triage preserved untouched).

---

## 1. Current Repository Structure & Size

Static client-side React + TypeScript + Vite SPA with zero backend and zero runtime network calls.

### Root & Config
- `package.json` — React `^19.3.1`, `react-dom ^19.3.1`, `lucide-react ^1.82.0`, `@fontsource/noto-sans-telugu ^5.3.0`; devDependencies: `typescript ~6.0.3`, `vite ^8.4.0`, `vitest ^5.1.2`, `@playwright/test ^1.65.1`, `@testing-library/react ^16.3.3`, `eslint ^10.15.0`.
- `tsconfig.json` / `tsconfig.app.json` / `tsconfig.node.json` — Strict TypeScript (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noUncheckedIndexedAccess: true`, `verbatimModuleSyntax: true`, `isolatedModules: true`).
- `vite.config.ts` — Vite + `@vitejs/plugin-react` + Vitest (`environment: 'jsdom'`, `include: ['src/**/*.test.{ts,tsx}']`). No PWA plugin or service worker configured yet.
- `playwright.config.ts` — Chromium (`Pixel 7` profile), `testDir: './tests/e2e'`, runs `npx tsc -b && npx vite build --mode e2e && npx vite preview --port 4173 --strictPort`.
- `Dockerfile` / `docker-compose.yml` / `nginx.conf` — Multi-stage Node 24 build served by nginx on port 3000 with strict headers (`Content-Security-Policy`, `Permissions-Policy: microphone=(self), camera=(), geolocation=()`, `connect-src 'self'`, `img-src 'self' data:`).
- `index.html` — No `<link rel="manifest">` or service worker registration yet.

### Source Inventory (`src/` — 29 files, 6,034 lines total; `tests/e2e/app.spec.ts` — 257 lines)

| Module | Files | Lines (code / test) | Role |
|---|---|---|---|
| **Entry & Shell** | `src/main.tsx`, `src/App.tsx`, `src/App.test.tsx`, `src/styles.css` | 465 TS/TSX + 1,641 CSS / 11 test | Root wiring, `VoiceController`, auto-listen turn-taking, consent & history persistence, responsive teal+marigold UI |
| **Domain (`src/domain/`)** | `types.ts`, `normalize.ts`, `symptoms.ts`, `parser.ts`, `answers.ts`, `triage.ts`, `flow.ts`, `demo.ts` | 903 code / 711 test | Pure ES2022 TS deterministic Telugu/English parser, negation logic, 30-symptom dictionary, ordered SIMULATED triage rules, 7-step `flowReducer`, 5 demo scenarios |
| **Speech (`src/speech/`)** | `types.ts`, `index.ts`, `controller.ts`, `webSpeech.ts`, `fake.ts` | 489 code / 102 test | `SpeechAdapter` boundary, `VoiceController`, `WebSpeechAdapter` (strict `te-IN` / `en-IN` voice check), `FakeSpeechAdapter` (`__SV_FAKE_SPEECH__` stripped in prod) |
| **Storage (`src/storage/`)** | `history.ts` | 177 code / 100 test | Consent-gated `localStorage` (`swasthyavaani.*` prefix, max 20 sessions, corrupt backup slot, `deleteAllData()`) |
| **i18n (`src/i18n/`)** | `strings.ts` | 341 code / 0 test | Telugu (`te`) and English (`en`) UI copy, questions, tier messages, simulated PHCs, reason templates, `readBack()` |
| **UI (`src/ui/`)** | `components.tsx`, `screens.tsx`, `prompts.ts` | 993 code / 36 test | 7 triage screens, `Vaani` avatar, `IconGrid`, `WhyPanel`, `DemoPanel`, `Call108` (`tel:108`), `Tele-MANAS` (`tel:14416`) |
| **E2E (`tests/e2e/`)** | `app.spec.ts` | 257 test | Playwright E2E journeys using `__SV_FAKE_SPEECH__` |

---

## 2. Baseline Verification Status (Observed)

- `npm run check` (`tsc -b && eslint . && vitest run && vite build`): **Passed** (exit code 0).
  - `vitest run`: **9 test files passed, 214 unit tests passed**:
    - `history.test.ts` (9), `normalize.test.ts` (5), `controller.test.ts` (16), `triage.test.ts` (30), `answers.test.ts` (41), `flow.test.ts` (22), `parser.test.ts` (86), `prompts.test.ts` (4), `App.test.tsx` (1).
  - `vite build`: succeeded (`dist/index.html`, `dist/assets/*.woff/woff2/css/js`).
- `npm run test:e2e`: **18 `test(...)` blocks** inspected in `tests/e2e/app.spec.ts` (earlier run was terminated before completion per user request, so Playwright execution has not completed in this session yet).

---

## 3. Baseline Constraints & Integration Considerations (Web-Only PWA)

1. **Zero-external-request E2E invariant (`tests/e2e/app.spec.ts`):**
   - Line 246 asserts `external === []` during triage demo navigation. All backend calls (`/api/...`) must be same-origin (via Vite dev proxy & nginx reverse proxy in Docker Compose) and never triggered automatically on boot or during triage / offline demo mode.
2. **Nginx security headers (`nginx.conf`):**
   - Currently sets `Permissions-Policy "microphone=(self), camera=(), geolocation=()"`. Must be updated to `camera=(self)` for browser camera capture, `img-src 'self' data: blob:` for image previews/crops, and proxy `/api/` to the backend container.
3. **Browser speech & Telugu voice availability (`src/speech/webSpeech.ts`):**
   - `WebSpeechAdapter.pickVoice('te-IN')` strictly checks for a `te-IN` / `te` voice; if absent, `speak()` returns `'skipped'` and `App.tsx` displays `voiceMissing` rather than reading Telugu in an English voice.
   - Extending with speed control (`rate`), pause/repeat, and optional server TTS (e.g., MMS-TTS behind a flag) must preserve `VoiceController` turn-taking and never leak non-Telugu voices onto Telugu text.
4. **Triage isolation (`src/domain/`, `src/App.tsx`):**
   - `src/domain/*` has zero external dependencies and must remain purely deterministic, never touching LLM/OCR/prescription code.
   - `App.tsx` currently owns the full viewport for the 7-step triage flow; adding top-level navigation (Triage vs. Prescriptions / Reminders / Library / Settings) must keep the default entry, welcome screen, all `data-testid`s, `SIMULATED` badges, and `"ఇది రోగ నిర్ధారణ కాదు"` intact so all 214 unit + 18 E2E tests remain untouched and green.
5. **PWA & Web Push requirements:**
   - Service worker must handle offline app shell caching + Web Push `push` & `notificationclick` events (with `"Taken"`, `"Remind in 15 min"`, `"Skip"` actions), while respecting Vite's hashed assets and `/api/` network-only exclusions (never caching unencrypted PII/images in SW HTTP cache).
6. **Consent & Storage (`src/storage/history.ts`):**
   - `deleteAllData()` deletes every `localStorage` key starting with `swasthyavaani.`. Prescription client caches/settings and backend `DELETE /api/privacy/all` must integrate cleanly with this wipe flow.
