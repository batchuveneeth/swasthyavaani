# Decisions — swasthayavaani

One entry per decision. Newest last. Status: ✅ accepted · 🟡 proposed (awaiting gate approval) · 🔁 superseded · ⏸ deferred.

Format:

```
### D-001 · <decision> · <YYYY-MM-DD> · ✅
Why: <the reason, alternatives considered, trade-off accepted>.
```

### D-001 · Follow the 8-phase approval-gated lifecycle · 2026-11-27 · ✅
Why: research before building; the owner approves each gate (see `CLAUDE.md`).

### D-002 · Goal is a hackathon entry; deliverable is a prompt for an AI app builder · 2026-11-27 · ✅
Why: the owner confirmed it. For a hackathon, the business risks found in Phase 01 (crowded market, no distribution, no revenue, CDSCO licensing) don't block a clearly SIMULATED demo. Phase 01's recommendation is revised from PIVOT to PROCEED for this scope (`docs/discovery/DISCOVERY_SUMMARY.md`). The team writes the prompt (`docs/product/HACKATHON_PROMPT.md`), not the app code. The PIVOT recommendation applies again if this becomes a real product.

### D-003 · Write Phase 02 and 03 docs before any code; review them together at Gate 03 · 2026-11-27 · ✅
Why: the owner chose "write Phase 02/03 docs first" over fast-tracking straight to code, which means proceeding past Gate 01 with hackathon scope. Because of the 30 Nov deadline, the PRD (Gate 02) and the architecture (Gate 03) are presented together for one review. Both still need the owner's explicit approval before Phase 04 code.

### D-004 · The hackathon also requires a working prototype · 2026-11-27 · ✅
Why: the hackathon build brief requires a public GitHub repo that starts with `docker compose up` on a port, with no secret keys, ≥ 300 lines of own code, a ≤ 3-minute demo video and a text-first pitch deck PDF, due 30 Nov. This extends D-002: the deliverable is now the prompt **and** the code.

### D-005 · Stack: React + TypeScript + Vite static SPA, served by nginx in Docker on port 3000 · 2026-11-27 · 🟡
Why: the owner chose React + TS + Vite. It has the fewest moving parts that meet "no keys, one command". Rejected: plain TS (more hand-rolled UI); Next.js with server STT (needs keys and a backend). Details in `docs/architecture/TECH_STACK.md`.

### D-006 · Pin TypeScript ~6.0 (not 7.0) · 2026-11-27 · 🟡
Why: `typescript-eslint` 8.74 declares peer `typescript <6.1.0` (checked with `npm view`, 2026-11-27). Revisit when typescript-eslint supports TS 7.

### D-007 · Speech uses only the browser Web Speech API; no server STT/LLM in v1 · 2026-11-27 · 🟡
Why: there are no keys, no cost and no backend, which meets the hackathon "starts without keys" rule. Text/tap fallback and Demo mode cover browsers without `te-IN`. Server STT (Sarvam/Bhashini/IndicConformer) is in the backlog (US-B1).

### D-008 · No database; consent-gated localStorage; raw transcripts never stored · 2026-11-27 · 🟡
Why: device-only data, privacy on shared phones, no server. Schema in `docs/architecture/DATABASE_SCHEMA.md`.

### D-009 · Deterministic ordered triage rules; "don't know" = cautious, including Emergency for unknown breathing/chest answers · 2026-11-27 · 🟡
Why: transparent, testable and explainable (Why? panel), with no hallucination risk; this is our differentiator. Sending "don't know" on breathing/chest to Emergency is the cautious choice. **The owner needs to confirm this at Gate 03** (it may over-triage).

### D-010 · Self-host the Noto Sans Telugu font; the app makes no network requests of its own · 2026-11-27 · 🟡
Why: privacy (FR18), offline UI, and a strict CSP.

### D-011 · Speech behind a `SpeechAdapter` interface with a fake adapter for tests · 2026-11-27 · 🟡
Why: real speech APIs can't be automated. The adapter makes turn-taking, silence and failure handling unit- and E2E-testable.

### D-012 · Git: Claude makes local milestone commits; the owner creates the repo and pushes; no co-author trailer · 2026-11-27 · ✅
Why: the owner's instruction.

### D-013 · Stay free and non-commercial in v1 · 2026-11-27 · 🟡
Why: SIMULATED, unvalidated rules; CDSCO clearance would be needed to charge; target users can't pay. See `docs/product/MONETIZATION.md`.

### D-014 · Extra deliverables: pitch deck PDF and video shot list; no live-link setup · 2026-11-27 · ✅
Why: the owner's selection. The live link is optional in the brief.
