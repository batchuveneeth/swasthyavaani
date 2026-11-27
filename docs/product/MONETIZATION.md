# Monetization

_Phase 02 · swasthayavaani · 2026-11-27_

## Market pricing

From `../discovery/COMPETITOR_ANALYSIS.md`:
- Symptom Sort: **₹199 per consultation** ⚠️ (self-reported).
- Jivi, Symtho, YOOSA, Bharosa: no public pricing ⚠️. Jivi's consumer app is free.
- Ada: free consumer app with B2B licensing.
- Infermedica: B2B API, quote-only, with a 2,000-call trial ✅.
- Free substitutes: Gemini Live (Telugu), 104/108, eSanjeevani.

## Recommendation

**Stay free and non-commercial.** This is a hackathon prototype with SIMULATED, unvalidated rules. Charging for triage would also require CDSCO medical-device clearance (`../discovery/PROBLEM_STATEMENT.md` C1). Our end users are the least able to pay, and free alternatives exist. **No payments code in v1.**

If the project continues after the finale, the realistic path is **B2B/B2G**, not consumers.

## Options

| Option | What's paid | Pros | Cons |
|---|---|---|---|
| Free / grant-funded (**v1**) | Nothing; funded by hackathon prizes, CSR or health grants | Matches users' ability to pay; no regulatory claims tied to revenue | No revenue |
| B2G programme licence | State health department or NHM licenses it for ASHA workers / the 104 helpline | One buyer reaches many users; aligns with public health | Long procurement; needs clinical validation and CDSCO clearance |
| B2B per-seat (clinics, hospital call desks) | Monthly fee per clinic for Telugu voice intake | Clear budget holder; supervised use lowers risk | Sales effort; integration requests |
| NGO partnerships | Cost-recovery per programme | Mission fit; field access | Small budgets |
| Consumer pay-per-use (₹199-style) | Each assessment | Simple | Target users won't pay; competes with free Gemini/104 |

## Prerequisites before charging

- Clinical advisor sign-off and the vignette validation passed (validation plan T3).
- CDSCO risk classification and a licence pathway confirmed with legal advice.
- DPDP-compliant consent and retention design (most obligations apply from May 2027).
- At least 2 institutional partners asking for a pilot (validation plan T5).
- Payment rails only then: Razorpay or bank invoicing for B2B. No consumer billing planned.
