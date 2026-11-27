# Tech Stack

_Phase 03 · swasthayavaani · 2026-11-27 · versions checked with `npm view` on 2026-11-27._

## Stack comparison

| Option | Maintainability | Cost | Speed to build | Fit with PRD / hackathon rules |
|---|---|---|---|---|
| **A. React + TypeScript + Vite, static build served by nginx in Docker** (**chosen**, owner-approved) | High: components per screen, typed domain logic, large ecosystem | ₹0 | Fast; familiar to judges and reviewers | ✅ No backend, no keys; one-command Docker; easy to test with Vitest + Playwright |
| B. Plain TypeScript + Vite (no framework) | Medium: hand-rolled rendering and state for ~9 screens | ₹0 | Slower UI work | ✅ Fits, smallest bundle, but more custom code to get wrong |
| C. Next.js + server route proxying Sarvam/Gemini STT | Medium: server + client | API costs; **needs keys** | Slower | ❌ Breaks "starts without secret keys"; adds a backend and a data processor |

## Choices

| Layer | Choice | Why | Alternatives considered |
|---|---|---|---|
| Client | **React 19.3 + TypeScript 6.0 + Vite 8.4** (`@vitejs/plugin-react` 6.3) | Owner choice; fewest moving parts for a typed SPA | Plain TS (B), Next.js (C) |
| TypeScript version | **Pin `~6.0`**, not 7.0 | `typescript-eslint` 8.74 declares peer `typescript >=4.8.4 <6.1.0`; TS 7 would break linting | TS 7 (native compiler); revisit when typescript-eslint supports it |
| Speech | **Browser Web Speech API**: `SpeechRecognition` / `webkitSpeechRecognition` (`te-IN`, fallback `en-IN`) + `speechSynthesis` | No keys, no cost, no backend | Sarvam STT (~₹30/hr), Bhashini, Gemini Live API, IndicConformer: all backlog (US-B1) |
| Triage logic | **Deterministic TypeScript rule engine + dictionary parser** (no LLM) | Transparent, testable, explainable "Why?"; no keys | LLM classification: opaque, needs keys, can hallucinate |
| Styling | Plain CSS with custom properties (design tokens) | Zero dependencies; tokens map directly from `UI_UX_SPECIFICATION.md` | Tailwind (extra build config for little gain at this size) |
| Font | **`@fontsource/noto-sans-telugu` 5.3** (OFL-1.1), self-hosted | Correct Telugu shaping; no external font request (privacy, FR18) | Google Fonts CDN (network call), system fonts (inconsistent Telugu rendering) |
| Backend | **None** | Not needed; hackathon rule: no keys | — |
| Database | **None**; `localStorage` after consent (see `DATABASE_SCHEMA.md`) | Device-only data | IndexedDB (overkill for ≤ 20 small records) |
| Auth | **None** | No accounts in v1 | — |
| Payments | **None** | Free, non-commercial (`../product/MONETIZATION.md`) | — |
| Unit tests | **Vitest 5.1** + jsdom 31 + @testing-library/react 16.3 | Native to Vite; fast TDD for parser/triage/flow | Jest (extra transform config) |
| E2E tests | **Playwright 1.65** (Chromium) with an injected fake speech adapter | Real speech can't be automated; the adapter makes flows deterministic | Cypress |
| Lint | **ESLint 10** + `typescript-eslint` 8.74 + `eslint-plugin-react-hooks` 7.1 + `eslint-plugin-react-refresh` | Standard React/TS setup | Biome (fine, but less familiar to reviewers) |
| Container | **Docker multi-stage**: `node:24-alpine` build → `nginx:alpine` serving `dist/` on container port **3000**; compose maps `3000:3000` | One command; matches the hackathon example port | Vite preview in a container (dev server in prod; less robust) |
| Hosting (optional live link) | Not in scope (owner chose no live-link setup) | — | Cloudflare Pages / Netlify / GitHub Pages (free) |
| Analytics / errors | **None** (FR18: no network calls) | Privacy; no keys | PostHog / Sentry (later, with consent) |

Node for local dev: v24 (installed 24.4.1; Vite 8 requires `^20.19.0 || >=22.12.0`).

## Running cost

| Users | Cost / month | Notes |
|---|---|---|
| 0 | ₹0 | Static files; local Docker |
| 100 | ₹0 | Each judge/user runs it locally, or it's on a free static host |
| 1,000 | ₹0 | Free static hosting tiers cover this. Speech recognition is done by the browser vendor's service at no cost to us. |

**What it depends on, and what happens if it stops or gets costly** (for the pitch deck):
- Chrome's recognition uses Google's servers. If `te-IN` stops working or becomes restricted, the app already falls back to text + icon grid. The upgrade path is server STT (Sarvam ~₹30/audio-hour, Bhashini, or self-hosted IndicConformer, MIT licence) behind an optional key, with "key not set" handling.
- `speechSynthesis` Telugu voices depend on the OS. If one is missing, the app shows large text and Demo-mode subtitles.
- No paid services, so there is no cost shock risk in v1.
