# Roadmap — swasthayavaani

## Status

_Updated 2026-11-27. Hackathon build due **30 Nov, 11:59 pm** (D-004)._

| Phase | Gate | Status |
|---|---|---|
| 01 Discovery & validation | Gate 01 | ✅ Passed: owner chose to proceed with hackathon scope (D-002, D-003) |
| 02 Product strategy & PRD | Gate 02 | 🟠 Docs complete; reviewed together with Gate 03 (D-003) |
| 03 UI/UX & architecture | Gate 03 | 🟠 Docs complete; **awaiting owner approval before any code** |
| 04 Build the MVP | Gate 04 | ⬜ Planned milestones M1–M6 (`docs/architecture/SYSTEM_DESIGN.md`) |
| 05 QA, security & performance | Gate 05 | ⬜ |
| 06 Release | Gate 06 | ⬜ Hackathon submission (GitHub, video, deck); owner pushes |
| 07 Branding & launch | Gate 07 | ⬜ |
| 08 Analytics & growth | Gate 08 | ⬜ |

**Current phase: 02 + 03. Waiting at the combined Gate 02/03.**

## Phase 01: done

- [x] Problem statement, target customers, competitor analysis, validation plan, discovery summary (`docs/discovery/`)
- [x] Goal confirmed: hackathon entry (D-002)
- [x] Hackathon prompt (747 words): `docs/product/HACKATHON_PROMPT.md`
- [x] Impact statement (459 words): `docs/product/HACKATHON_IMPACT.md`
- [ ] Before submitting the prompt: native Telugu proofread; test `te-IN` on the demo device
- [ ] _(optional for hackathon)_ Validation tests T1–T6

## Phase 02 + 03 tasks

- [x] PRD with MoSCoW, journeys, FR/NFR, metrics: `docs/product/PRD.md`
- [x] User stories US-1 to US-17 with acceptance criteria: `docs/product/USER_STORIES.md`
- [x] Monetization (stay free; B2B/B2G later): `docs/product/MONETIZATION.md`
- [x] Tech stack comparison, versions and costs: `docs/architecture/TECH_STACK.md`
- [x] System design, triage rules, milestones and risks: `docs/architecture/SYSTEM_DESIGN.md`
- [x] Storage schema (localStorage only): `docs/architecture/DATABASE_SCHEMA.md`
- [x] Security and privacy design: `docs/architecture/SECURITY_DESIGN.md`
- [x] UI/UX spec: tokens, screens, states, a11y: `docs/architecture/UI_UX_SPECIFICATION.md`
- [x] Check commands recorded in `CLAUDE.md`
- [ ] **Owner approval of Gate 02/03**, including D-009 ("don't know" on breathing/chest → Emergency)

## Backlog (Phase 04 milestones, after Gate 03)

| # | Milestone | Status |
|---|---|---|
| M1 | Scaffold + Docker on :3000 + checks green | ⬜ |
| M2 | Domain logic (TDD): parser, negation, triage, flow | ⬜ |
| M3 | All screens with tap/text + Demo mode + i18n; Playwright journeys | ⬜ |
| M4 | Speech adapter, turn-taking, silence, failure fallbacks | ⬜ |
| M5 | Consent-gated history + delete; a11y pass | ⬜ |
| M6 | Parallel reviews; README; pitch deck PDF; video shot list | ⬜ |

Later (not MVP): `docs/product/USER_STORIES.md` → Backlog (US-B1 to US-B6).
