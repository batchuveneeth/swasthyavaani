# Validation Plan

_Phase 01 · swasthayavaani_

All tests below are **no-code** (CLAUDE.md: no application code before Gate 03). Anything public, any outreach, and any spending needs **owner approval** first.

## Riskiest assumptions

| # | Assumption | Confirming evidence | Kill / pivot signal |
|---|---|---|---|
| A1 | Telugu speakers face "how serious is this?" decisions often enough to care | ≥ 6 of 10 interviewees describe a specific recent episode where they were unsure and it cost them money, time or worry | Most say "I just call my doctor / relative" and feel no pain |
| A2 | They'd use a voice tool instead of their current workaround (relative, RMP, Gemini, 104) | In Wizard-of-Oz sessions, ≥ 70% complete the flow and say they'd use it again; ≥ 50% prefer it to asking Gemini when shown both | Users distrust it, or Gemini/104 is "good enough" |
| A3 | Telugu speech recognition is accurate enough on real dialect + code-mixed symptom speech | On 30 recorded phrases across 3 dialects, ≥ 1 tool keeps the key symptom words correct in ≥ 85% of phrases | < 70% on every tool → voice-first is not viable yet; fall back to tap-to-choose with audio prompts |
| A4 | A small rule set can triage safely | 2 doctors independently classify 30 vignettes. Our paper decision tree matches the doctors' consensus with **0 under-triage of Emergency cases** and ≥ 80% overall agreement. | Any Emergency vignette routed to Non-urgent that can't be fixed by a simple rule; or doctors disagree with each other so much that no protocol fits |
| A5 | Someone would pay, or adopt it institutionally | ≥ 2 of 8 clinics/NGOs/ASHA supervisors agree to a follow-up pilot conversation or letter of interest | Zero institutional interest → keep as a personal/portfolio project |
| A6 | A clinical advisor will join | ≥ 1 doctor (community medicine / emergency) agrees to review protocols | No clinician → must not test with real patients; prototype stays a demo |

## Cheapest tests first (before building)

| # | Test | Validates | Cost | Time | Success threshold |
|---|---|---|---|---|---|
| T1 | **Problem interviews**: 10 Telugu speakers (≥ 4 rural/older or caregivers), in person or by phone in Telugu. Script: last time you or family felt unwell, what did you do, who did you ask, what did it cost? Don't pitch. | A1 | ₹0–2,000 (thank-you recharges) | 1–2 weeks | ≥ 6/10 describe a real, costly moment of uncertainty |
| T2 | **ASR bake-off using existing playgrounds (no code)**: record 30 short Telugu symptom phrases from 3+ speakers (Telangana, Coastal, Rayalaseema; include code-mix like "BP ekkuva ga undi"). Run them through Sarvam's playground, Google (Gemini/Live API console or Gboard voice typing), Chrome `te-IN` dictation on a demo site, and Bhashini if registration is quick. Score key-term accuracy. | A3, C4–C6 | ₹0 (free tiers) | 3–4 days | ≥ 1 provider ≥ 85% key-term accuracy |
| T3 | **Paper triage protocol + vignette review**: draft a red-flag decision tree (adapted from published sources such as WHO emergency triage danger signs; to be chosen in Phase 02). Write 30 vignettes (10 per pathway, incl. tricky ones). 2 doctors classify blind. Compare. | A4, A6 | ₹0 (ask as a favour) or ~₹5–10k honorarium (**needs approval**) | 2–3 weeks | 0 Emergency under-triage; ≥ 80% agreement |
| T4 | **Wizard-of-Oz voice test**: over a WhatsApp voice call, a Telugu speaker plays "SwasthyaVaani" and follows the paper protocol exactly. 10–15 participants role-play **scripted scenarios** (never their real current illness). Measure completion, comprehension of the final advice (teach-back), trust, time taken. Then show Gemini Live on the same scenario. | A2 | ₹0–2,000 | 2 weeks (can overlap T1) | ≥ 70% complete + correct teach-back; ≥ 50% prefer it to Gemini |
| T5 | **Institutional discovery calls**: 8 conversations with clinic owners, ASHA supervisors, NGO programme leads and medical college community-medicine faculty in AP/TS. | A5, A6 | ₹0 | 3 weeks | ≥ 2 want a follow-up / pilot talk; ≥ 1 clinical advisor |
| T6 | **Competitor teardown**: install Jivi; test Symtho/YOOSA WhatsApp flows and Gemini Live with the same 10 scripted scenarios in Telugu. Mine Play Store reviews for complaints about language and trust. | Differentiation | ₹0 | 2–3 days | Find ≥ 2 consistent failures we can credibly fix (e.g., dialect, unsafe advice, no 108 escalation) |
| T7 _(optional, only after T1–T4 pass)_ | Telugu landing page + 60-sec demo video, shared in community groups; measure sign-ups / "notify me". | A1/A2 at scale | ₹0 (free hosting) | 2 weeks | ≥ 5% visitor→sign-up from ≥ 300 visitors. **Needs approval (public).** Note: weak signal for rural users. |

**Safety rule for all tests:** no real medical advice to real people. Scenarios are scripted. Every session ends with: "For a real emergency call 108; for health advice call 104."

## Decision rule

- **Proceed to Phase 02 as a validated product direction** if T1, T2 and T3 pass **and** T5 yields at least one clinical advisor and one institutional lead.
- **Proceed as a portfolio / research prototype only** (demo with synthetic cases, published protocol, no real patients) if T2 and T3 pass but T1 or T5 is weak.
- **Pivot the modality** (WhatsApp voice note / IVR instead of web, or tap-based with audio prompts instead of free speech) if T2 fails or T4 shows the browser is a barrier.
- **Stop** if T3 shows we can't avoid Emergency under-triage, or no clinician is willing to be involved **and** the owner's goal is a real-world product.
