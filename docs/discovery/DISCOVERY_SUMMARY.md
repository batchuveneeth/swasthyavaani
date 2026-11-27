# Discovery Summary & Recommendation (Gate 01)

_Phase 01 · swasthayavaani · 2026-11-27_

Legend: ✅ evidence-backed · ⚠️ assumption / unverified. Details and sources are in the sibling docs.

## Executive summary

- **The problem is real, but it is "which service, right now, in my language", not "no service exists".** 108, 104 and eSanjeevani are free and established in AP/Telangana; AP leads eSanjeevani usage ✅. How often Telugu speakers feel this uncertainty, and how much it costs them, is ⚠️ unvalidated.
- **The market is crowded.** At least 6 Indian products already claim voice and/or Telugu health triage (Jivi, Bharosa AI, Symtho, YOOSA, GoDavaii, Symptom Sort). Google's Gemini Live speaks Telugu for free on Android ✅. **Our idea as stated (voice + Telugu + triage) is not differentiated.**
- **Regulation and safety are the biggest hurdles, not technology.** CDSCO's final Medical Device Software guidance (Jul 2026) very likely covers triage software with a medical purpose ✅ (exact class ⚠️). Symptom-checker triage accuracy in the literature ranges from 48.8% to 90.1%, with documented emergency under-triage ✅. We have no clinician ⚠️.
- **The technology is feasible and cheap.** Telugu STT is available from Sarvam (~₹30/audio-hour), Bhashini, the Gemini Live API and open-source IndicConformer ✅. Browser Web Speech `te-IN` support is **unproven** and should not be relied on ⚠️.
- **The only credible edge** is a **transparent, clinician-validated, published Telugu triage protocol**: deterministic red-flag rules, with an LLM/ASR used only to understand speech. It would be sold or given to **intermediaries** (ASHAs, clinics, NGOs) rather than consumers. No competitor publishes clinical validation ⚠️.
- **We have no distribution** to consumers ✅ (project fact). Intermediaries are reachable only through slow relationship building ⚠️.

## Business opportunity

| Factor | Assessment |
|---|---|
| Demand | **Unknown → plausible.** Large population (~83M L1 speakers ✅) and real access gaps. Free substitutes (Gemini, 104, eSanjeevani) may already absorb much of the need ⚠️. Interviews needed. |
| Differentiation | **Weak as stated.** Possibly moderate if repositioned around validated, auditable safety + Telugu dialect depth + intermediary workflow. |
| Distribution (can we reach users?) | **Poor for consumers** (no audience; competing with Google and funded apps). **Possible but slow for B2B/B2G** (medical colleges, NGOs, clinics in AP/TS). |
| Cost to build / run | **Low for a prototype**: static web front end + one small serverless STT/LLM proxy; STT ~₹30/audio-hour; most providers have free tiers ⚠️. **High for a real product**: clinical validation, CDSCO pathway, DPDP compliance, liability cover. |
| Revenue potential | **Low from consumers** (target users unlikely to pay; ₹199/consult is the only public price, unverified). **Moderate but slow from B2B/B2G** (per-seat for clinics, programme contracts/grants for NGOs and the state). |
| Key risks | Under-triage harm; CDSCO classification; no clinician; Telugu ASR accuracy on dialect/code-mix; web is the wrong channel for rural users; Google/Jivi out-executing us. |

## Recommendation

### **PIVOT: change the goal and channel; don't build as-is.**

Build SwasthyaVaani as a **non-commercial, safety-first research prototype**, and only commit to it as a product if validation says so:

1. **Reframe the product.** Instead of "a consumer voice triage app competing with Jivi and Gemini", build **"an open, clinician-reviewed Telugu voice triage protocol + demo"**. Deterministic red-flag rules decide the pathway, and AI is used only to understand speech. It is shown to intermediaries (ASHA programmes, clinics, NGOs, medical colleges) as the eventual users.
2. **Keep the web prototype**, which is fine for demos, testing and stakeholder conversations. But treat **WhatsApp voice notes / IVR** as the likely real channel if this ever goes live.
3. **Run the cheap no-code tests first** (`VALIDATION_PLAN.md`), in this order:
   - **T2** ASR bake-off: is Telugu voice even accurate enough?
   - **T3** paper protocol + doctor vignette review: can we avoid under-triage?
   - **T1** interviews.
   - **T5** institutional calls / find a clinical advisor.
   - T4 and T6 in parallel.
4. **Hard limits until a clinician signs off:** synthetic/scripted scenarios only, no real patients, no public launch, always show 108/104.

**If your goal is a portfolio piece or learning project**, this pivot costs you nothing. You can proceed to Phase 02 with the reframed scope now and run validation alongside it. **If your goal is a business**, do not go to Phase 02 until T1, T2, T3 and T5 pass. A straight consumer launch would be a **STOP**: crowded, unpaid, regulated, no distribution.

## Update 2026-11-27: the goal is a hackathon

The owner confirmed that SwasthyaVaani is a **hackathon entry**. The deliverable is a prompt the organisers give to an AI app builder (`DECISIONS.md` D-002).

**Revised recommendation for this goal: PROCEED** with a scoped, clearly SIMULATED web demo. The business-level concerns above (crowded market, no distribution, monetization, CDSCO licensing) don't block a hackathon prototype. Two things carry over directly:

- **Pitch angle:** the safety-first, transparent design is our differentiator against Jivi, Bharosa and Gemini. That means explicit rule order, a "Why this guidance?" panel, never diagnosing, and 108 always visible.
- **Demo risk:** browser Telugu recognition and speech output are unproven (constraints C4 and C7 in `PROBLEM_STATEMENT.md`). So the prompt includes a Demo-scenarios mode with English subtitles.

The validation plan is optional for the hackathon. Only the `te-IN` device check from T2 is essential before demo day.

The prompt is in `docs/product/HACKATHON_PROMPT.md`.

If the team later wants to turn this into a real product, the original PIVOT recommendation and validation plan apply again.

## Owner decision needed (Gate 01)

- [ ] **Proceed with the pivot** (non-commercial, safety-first, clinician-reviewed protocol + web demo; intermediaries as eventual users)
- [ ] **Proceed as originally stated** (consumer web voice triage app). Not recommended; the risks above are accepted.
- [ ] Pivot to something else: …
- [ ] Stop / keep as a personal project

Also needed from the owner:

1. **Goal:** portfolio/learning prototype or business? This sets which decision rule in `VALIDATION_PLAN.md` applies.
2. **Approval to run T1–T6.** They are free and no-code, but T3/T5 involve contacting doctors and institutions, which counts as external communication.
3. **Do you have access to a doctor** (family, friend, medical college contact) who could act as clinical advisor?
4. **Budget ceiling**, if any, for a clinician honorarium (~₹5–10k) or paid STT beyond free tiers.
