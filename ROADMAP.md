# Roadmap — swasthayavaani

## Status

_Updated 2026-11-27. Hackathon build due **30 Nov, 11:59 pm** (D-004)._

| Phase | Gate | Status |
|---|---|---|
| 01 Discovery & validation | Gate 01 | ✅ Passed: owner chose to proceed with hackathon scope (D-002, D-003) |
| 02 Product strategy & PRD | Gate 02 | ✅ Approved 2026-11-27 (with Gate 03) |
| 03 UI/UX & architecture | Gate 03 | ✅ Approved 2026-11-27 ("start building") |
| 04 Build the MVP | Gate 04 | 🟠 M1–M6 complete; **awaiting owner review: is v1 ready for QA / submission?** |
| 05 QA, security & performance | Gate 05 | ⬜ Real-device check (Chrome `te-IN`, Telugu voice), CSP vs speech, Telugu proofread |
| 06 Release | Gate 06 | ⬜ Hackathon submission: public GitHub repo (owner pushes), YouTube video, deck PDF |
| 07 Branding & launch | Gate 07 | ⬜ |
| 08 Analytics & growth | Gate 08 | ⬜ |

**Current phase: 04. Waiting at Gate 04.** Report: `docs/engineering/IMPLEMENTATION_REPORT.md`.

## Phase 01: done

- [x] Discovery docs (`docs/discovery/`)
- [x] Goal confirmed: hackathon entry (D-002)
- [x] Hackathon prompt (747 words): `docs/product/HACKATHON_PROMPT.md`
- [x] Impact statement (459 words): `docs/product/HACKATHON_IMPACT.md`
- [ ] Before submitting the prompt: native Telugu proofread; test `te-IN` on the demo device
- [ ] _(optional for hackathon)_ Validation tests T1–T6

## Phase 02 + 03: done

- [x] PRD, user stories, monetization (`docs/product/`)
- [x] Tech stack, system design, storage, security, UI/UX (`docs/architecture/`)
- [x] Check commands in `CLAUDE.md`
- [x] Gate 02/03 approved, including D-009

## Phase 04 milestones

| # | Milestone | Status | Commit |
|---|---|---|---|
| M1 | Scaffold + Docker on :3000 + checks green | ✅ | `ba4e230` |
| M2 | Domain logic (TDD): parser, negation, triage, flow | ✅ | `d1902ce` |
| M3 | All screens with tap/text + Demo mode + i18n; Playwright journeys | ✅ | `7ccda17` |
| M4 | Speech adapter, turn-taking, silence, failure fallbacks | ✅ | `7ccda17` |
| M5 | Consent-gated history + delete; a11y pass | ✅ | `7ccda17` |
| M6 | Parallel reviews (code, React, silent-failure, clinical) and fixes; README; pitch deck PDF; video shot list | ✅ | `02f7330` + docs commit |

## Submission checklist (owner)

- [ ] Create a **public** GitHub repo and push (`gh auth login` first). Claude does not push.
- [ ] From a fresh clone, run `docker compose up --build` and open http://localhost:3000.
- [ ] Record the ≤ 3 min video (`docs/hackathon/VIDEO_SHOT_LIST.md`) and upload it to YouTube (public or unlisted).
- [ ] Submit `docs/hackathon/SwasthyaVaani-Pitch-Deck.pdf`.
- [ ] Native Telugu proofread of the app strings (`src/i18n/strings.ts`, `src/domain/symptoms.ts` labels).

Later (not MVP): `docs/product/USER_STORIES.md` → Backlog (US-B1 to US-B6).
