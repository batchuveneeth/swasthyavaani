# Changelog — swasthayavaani

## [Unreleased]

### Added
- Project created from `ai-product-factory` on 2026-11-27.
- Phase 01 discovery docs (problem statement, target customers, competitor analysis, validation plan, discovery summary) on 2026-11-27.
- Hackathon submission prompt, reviewed and revised (`docs/product/HACKATHON_PROMPT.md`); D-002 records the hackathon goal (2026-11-27).

- Hackathon Round 1 impact statement (`docs/product/HACKATHON_IMPACT.md`, 459 words) (2026-11-27).

- Phase 02 docs (PRD, user stories, monetization) and Phase 03 docs (tech stack, system design, storage schema, security, UI/UX) (2026-11-27).
- Decisions D-003 to D-014 (2026-11-27).
- **Working prototype** (Phase 04, 2026-11-27):
  - Telugu voice-first guidance app: 7 screens, speech adapter with turn-taking and failure handling, symptom parser with negation, SIMULATED triage, Demo mode, consent-gated history.
  - Docker on port 3000.
  - 191 unit tests and 17 Playwright journeys.
- Review fixes from the code, React, silent-failure and clinical-safety reviews (D-015 to D-018).
- Hackathon pitch deck PDF and video shot list (`docs/hackathon/`). Implementation report (`docs/engineering/`).
- Engagement/UX pass (2026-11-29): welcome value card and prominent demo entry, Retry button on speech failures, "before you go" checklist on Emergency/Urgent, larger tap targets and responsive layouts for phone/tablet/desktop.
- More SIMULATED deterministic rules (D-019, 2026-11-29): blood in vomit, throat/lip swelling and sudden severe headache as Emergency; fever + stiff neck as Emergency; high BP + headache/pregnancy, fever + rash, dehydration risk and elderly injury as Urgent, with bilingual "Why?" reasons and tests. Added a fifth demo scenario for blood in vomit.

### Changed
- Hackathon prompt cut from ~1,500 to 747 words to meet the 800-word limit and restructured to match the scoring rubric (2026-11-27).
- Verified after the rule expansion (2026-11-29): `npm run check` clean with **214** unit tests; `npm run test:e2e` **18 passed**.
