# Security & Privacy Design

_Phase 03 · swasthayavaani · 2026-11-27 · full audit is a Phase 05 deliverable._

## Data handled

| Data | Where stored | Sensitivity |
|---|---|---|
| Microphone audio | Not stored by us. Streamed **by the browser** to its speech service (Chrome → Google) during recognition. | High (health speech) |
| Transcript text | In memory only for the session; never persisted | High |
| Session summary (patient type, symptom IDs, duration, severity, tier, reasons) | `localStorage`, only after consent, max 20 | High (health data on a possibly shared phone) |
| Consent flag, language preference | `localStorage` after consent | Low |

## Threats & controls

| Threat | Control |
|---|---|
| **Clinical harm from under-triage** (the top risk) | Deterministic ordered rules; `unknown` → cautious; emergency short-circuit; negated emergency symptoms are re-asked, not dropped; 108 on every screen; SIMULATED labels; disclaimer on every result; table-driven tests with zero emergency under-triage on the test vignettes |
| XSS via transcript or stored data | React escapes all text; **no `dangerouslySetInnerHTML`**; stored data validated on read; strict CSP |
| Malicious or third-party scripts | No third-party scripts, CDNs or analytics; fonts self-hosted; CSP `default-src 'self'` |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` |
| Microphone abuse | `Permissions-Policy: microphone=(self), camera=(), geolocation=()`; mic starts only on a user tap |
| Secrets leakage | No secrets exist; no env vars needed; `.env*` git-ignored |
| Supply chain | Lockfile + `npm ci`; minimal dependencies; `npm audit` in Phase 05; pinned Docker base images |
| Shared-phone privacy | Storage only after consent; raw transcript never stored; prominent "Delete my data" |
| Misleading claims | Never claims to contact anyone; `tel:108` opens the dialer only on tap; fictional PHC names marked SIMULATED |
| AuthN/AuthZ, rate limiting, payments | Not applicable: no accounts, server or payments |

nginx headers (in `nginx.conf`):

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
Permissions-Policy: microphone=(self), camera=(), geolocation=()
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
X-Frame-Options: DENY
```

`'unsafe-inline'` is allowed **for styles only**, because React `style` attributes need it. Phase 05 verifies that Chrome's speech recognition still works under this CSP. It is a browser-internal service, so `connect-src` should not affect it, but this must be checked.

## Privacy

- **What leaves the device:** only microphone audio, sent by the browser's own speech service while the mic is active. Our code makes **no network requests** (FR18).
- **Logged:** nothing. No analytics, no error reporting, no server logs beyond nginx access logs on the evaluator's own machine.
- **Retention:** session summaries stay until the user deletes them; capped at 20.
- **Third parties:** the browser vendor's speech service (governed by the browser's own privacy policy), disclosed in the consent text.
- **DPDP Act 2023:** v1 is a non-commercial prototype with consent-first storage on the device. A real deployment needs a privacy notice, a retention policy and a processor agreement for any server STT (see `../discovery/PROBLEM_STATEMENT.md` C8).

## Known gaps / Phase 05 checks

- Verify that the CSP does not block recognition or synthesis in Chrome and Edge.
- `npm audit` and a dependency review.
- Playwright check: no requests to non-localhost origins.
- Re-run `ecc:security-reviewer` and `ecc:healthcare-reviewer` on the triage engine and copy.
- Confirm "Delete my data" removes every `swasthyavaani.*` key.
