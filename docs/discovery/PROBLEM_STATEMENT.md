# Problem Statement

_Phase 01 · swasthayavaani · researched 2026-11-27._

Legend: ✅ verified with a source · ⚠️ unverified / assumption / single self-reported source.

## The problem

A Telugu-speaking person, or the family member caring for them, gets a new symptom: chest pain at night, a child with fever and fast breathing, dizziness after a fall. They have to decide quickly whether to:

- **call 108 / go to the emergency room now**;
- **see a doctor today or tomorrow** (PHC, private clinic, eSanjeevani teleconsult); or
- **manage at home and watch**.

What happens today (⚠️ assumption, to validate in interviews):

- People ask a relative, a local RMP / pharmacist or a WhatsApp group, or wait and see.
- Text symptom checkers are mostly English-first. Ada, for example, supports 7 languages and none are Indian ✅ ([App Store](https://apps.apple.com/us/app/ada-check-your-health/id1099986434), [Ada](https://ada.com/editorial/ada-brings-back-languages/)). They also assume the user can read and type.
- Over-triage costs money, a day's wages and travel to a district hospital. Under-triage costs lives: a delayed stroke, MI, sepsis or obstetric emergency.

**Who has it:** about 83M first-language Telugu speakers (2011 census) ✅ ([Wikipedia/Census 2011](https://en.wikipedia.org/wiki/Telugu_language)), most of them in Andhra Pradesh and Telangana. The pain is likely sharpest for rural, older, low-literacy users who own or share a smartphone ⚠️.

## Origin

This is the owner's idea, given as a prototype brief. No personal user research or clinician input yet ⚠️. **We do not yet know whether the owner wants a portfolio/research prototype or a business.** That changes the recommendation (see `DISCOVERY_SUMMARY.md`).

## Root causes

1. **Too few clinicians and too little access in rural areas.** So "should I travel?" is an expensive question. ⚠️ Widely reported, but not sourced in this pass.
2. **Health information is in the wrong language and modality.** Good triage content exists in English text. Users speak Telugu, often in a dialect (Telangana, Coastal Andhra, Rayalaseema), and many prefer voice to typing ⚠️.
3. **Public helplines exist but are under-used or uneven.** 104 (health advice) and 108 (emergency) operate in AP/Telangana ✅ ([HMRI](https://hmri.in/104-Advice.aspx), [Arogyavani](https://en.wikipedia.org/wiki/Arogyavani)). A 2022 report described Telangana's 104 service as "deplorable" ⚠️ ([Hans India](https://www.thehansindia.com/telangana/104-medical-services-in-deplorable-telangana-747632)). eSanjeevani passed 43 crore consultations nationally by Nov 2025, and Andhra Pradesh was the top state as of Mar 2025 ✅ ([NewKerala/Rajya Sabha reply](https://www.newkerala.com/news/o/esanjeevanifacilitates-43-cr-telemedicine-consultations-till-november-prataprao-jadhav-542), [Statista](https://www.statista.com/statistics/1607087/esanjeevani-total-consultation-by-state)). **So the gap is not "no service exists". It is "deciding which service, right now, in my language".**
4. **People don't trust apps for health decisions** ⚠️. They trust people (doctors, ASHAs, family).

## Constraints discovered (look hard: these can kill the idea)

| # | Constraint | Severity | Evidence |
|---|---|---|---|
| C1 | **Regulation: triage software is very likely a medical device in India.** CDSCO finalised its *Medical Device Software* guidance on 21 Jul 2026 (Doc CDSCO/MD/GD/MDSW/01/2026). Software with an intended **medical purpose**, including AI-enabled software and some mobile apps, falls under MDR 2017 risk classes A–D. "Never diagnoses" does **not** exempt us: routing someone to Emergency vs Non-urgent is a clinical-management purpose. AI-enabled MDSW must show performance in populations representative of the intended use. | 🔴 High for any real-patient deployment. Low for a non-deployed demo. | ✅ [Emergo by UL](https://www.emergobyul.com/news/india-cdsco-finalizes-guidance-medical-device-software), [Cyril Amarchand](https://corporate.cyrilamarchandblogs.com/2026/01/medical-device-as-software-has-cdsco-guidance-changed-the-rules/), [Nishith Desai](https://www.nishithdesai.com/research-and-articles/hotline/pharma-healthcare-update/from-code-to-compliance-decoding-indias-medical-device-software-guidance-15623). ⚠️ Our exact class has not been confirmed. Read the primary CDSCO text and get legal advice before any pilot. |
| C2 | **Clinical safety: under-triage is the core failure mode.** Systematic reviews put symptom-checker triage accuracy at **48.8–90.1%**. One included study found that 78.6% of emergency eye cases were under-triaged. Reviewers warn against using these tools on their own. | 🔴 High | ✅ [Wallace et al. 2022, npj Digit Med](https://www.nature.com/articles/s41746-022-00667-w), [Riboli-Sasco 2023, JMIR](https://pubmed.ncbi.nlm.nih.gov/37266983/), [Chambers 2019, BMJ Open](https://eprints.whiterose.ac.uk/138885/11/e027743.full.pdf) |
| C3 | **No clinician on the team.** The triage rules and red flags need clinical authorship and sign-off. Without that the prototype cannot be safely tested on real people. | 🔴 High | Project fact |
| C4 | **Browser speech recognition for Telugu is unreliable as a foundation.** The Web Speech API has only partial support. Safari uses a prefixed interface and sends audio to Apple. Firefox has effectively no support. **We found no documentation that `te-IN` recognition works in Chrome or Safari.** Must be tested. | 🟠 Medium | ✅ [caniuse](https://caniuse.com/speech-recognition), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API). ⚠️ Telugu support untested. |
| C5 | **Server-side Telugu STT exists and is cheap, but adds a backend and a data processor.** Options: Sarvam STT at about ₹30/hour of audio; Bhashini (government, needs registration, terms not confirmed); AI4Bharat IndicConformer (MIT licence, self-host); Google Gemini Live API lists `te-IN`. | 🟢 Solvable | ✅ [Sarvam pricing](https://docs.sarvam.ai/api-reference-docs/getting-started/pricing), [Gemini Live API languages](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/live-api/configure-language-voice), [Glific Bhashini guide](https://glific.github.io/docs/docs/Integrations/Bhashini%20ASR). ⚠️ Bhashini free-tier terms not confirmed. |
| C6 | **Telugu ASR accuracy on dialect, code-mixed (Telugu + English) and noisy rural audio is unknown.** Medical terms are often said in English ("BP", "sugar", "gas trouble"). One research prototype reported weaker Telugu translation quality. | 🟠 Medium | ⚠️ [AIVA paper](https://www.researchgate.net/publication/403729860_AIVA_AI-Based_Multilingual_Voice_Assistant_for_Healthcare_Support) (single source) |
| C7 | **Telugu text-to-speech in the browser depends on the device.** Android generally ships Google TTS Telugu voices. iOS and desktop are uncertain. | 🟡 Low–Med | ⚠️ unverified |
| C8 | **Privacy: DPDP Act 2023 + Rules notified 14 Nov 2025.** Phased: consent-manager rule from 13 Nov 2026, most obligations from 13 May 2027. Voice recordings of symptoms are personal data. Sending them to a third-party STT/LLM makes that vendor a processor. Consent and a retention policy are needed before real users. | 🟠 Medium | ✅ [PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf), [YourStory](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months). ⚠️ Exact phase dates come from law-firm summaries. |
| C9 | **A web app is the wrong channel for the target user** ⚠️. Rural users live in WhatsApp and phone calls, not URLs. A voice call (IVR) or WhatsApp voice note fits better than a browser. Competitors (Bharosa, Symtho, YOOSA) chose phone or WhatsApp. | 🟠 Medium | ⚠️ inference from competitor channel choices (see `COMPETITOR_ANALYSIS.md`) |
| C10 | **Liability.** A wrong "Non-urgent" answer that leads to harm is a legal and reputational risk for an individual developer. | 🔴 High for real use | ⚠️ not legally researched |

**Net:** none of these block a **demo/research prototype** tested only with synthetic cases and supervised sessions. C1, C2, C3 and C10 together **block a consumer launch** until there is a clinical partner, regulatory advice and validation data.

## Problem in one line

> "When I or someone in my family feels unwell, I want to know in Telugu, by speaking, whether this needs 108, a doctor soon, or home care. But the tools I can find are in English text or are a person I can't reach right now, so I guess, wait, or ask whoever is nearby."
