# Target Customers

_Phase 01 · swasthayavaani · personas are hypotheses until validated._

Legend: ✅ verified with a source · ⚠️ unverified / assumption.

## Key point: user ≠ customer

The people who most need this (rural, older, low-literacy Telugu speakers) are the **least likely to pay** ⚠️. Every competitor we found either targets urban consumers, sells B2B, or is grant- or government-funded (see `COMPETITOR_ANALYSIS.md`). So there are two segments to test, and they lead to different products.

## Segment A: end users (consumer)

- **Who:** Telugu-first adults in Andhra Pradesh and Telangana, plus caregivers of children and elderly parents. Also Telugu-speaking migrants elsewhere in India.
- **Size:** about 83M L1 Telugu speakers (2011 census) ✅ ([Wikipedia/Census](https://en.wikipedia.org/wiki/Telugu_language)). Rural India is 57% of India's ~950M internet users (IAMAI 2025) ✅ ([Telangana Today](https://telanganatoday.com/indias-internet-user-base-crosses-950-million-in-2025-iamai-report)). We found no figures for AP/TS specifically ⚠️.
- **Platform:** Android smartphone, often shared; WhatsApp-native; patchy data ⚠️.
- **Reachability for us:** 🔴 **Low.** We have no audience, no partner and no budget. Consumer health in India is dominated by apps with large marketing spend and by free general assistants (Gemini Live supports Telugu ✅).

## Segment B: intermediaries (B2B / B2G), probably the realistic path

- **Who:**
  - ASHA/ANM community health workers, who triage on behalf of households;
  - small clinics and hospital call desks that need Telugu intake before a doctor sees the patient;
  - NGOs running maternal/child or TB programmes in AP/TS;
  - state 104 helpline operators.
- **Why:** they already do triage, have a reason to standardise it, can supervise the tool (which lowers the C1/C2 risk), and have budgets or grants.
- **Precedent:** ASHABot (Microsoft Research + Khushi Baby) targets ASHAs ✅. Khushi (BharatGPT) is being rolled into India's TB programme in 12 languages ✅ ([YourStory](https://yourstory.com/ai-story/khushi-chatbot-bharatgpt-tb-patient-care)).
- **Reachability for us:** 🟠 **Medium-low.** Possible through cold outreach to NGOs, medical colleges and clinics in AP/TS, but sales cycles are long ⚠️.

## Personas (hypotheses)

| Persona | Context | Current workaround | Pain | What they'd value |
|---|---|---|---|---|
| **Lakshmi, 38, caregiver, village near Guntur** | Child has high fever at 11pm; husband away; low literacy; shared Android phone | Calls her sister, gives paracetamol, waits for morning | Fear of missing something serious vs cost of a night trip to the district hospital | Talk in her own Telugu, get a clear "go now / go tomorrow / watch for these signs" answer, one-tap 108 |
| **Venkatesh, 67, retired farmer, Rayalaseema** | Lives with his wife; chest tightness on exertion; doesn't type | Visits a local RMP or pharmacist; delays | Doesn't want to "trouble" his children in Hyderabad; dialect not understood by apps | Speaking slowly, being understood in his dialect, hearing the answer read aloud |
| **Swathi, 29, ASHA worker, Telangana** | Visits 30–50 households; asked "should we go to the PHC?" daily | Training manual, calls the ANM/MO, gut feel | Inconsistent decisions, blame when things go wrong, paperwork | A quick structured checklist in Telugu that documents why she referred |
| **Dr. Rao, clinic owner, Warangal** | Front desk overwhelmed with calls; patients describe symptoms vaguely | Receptionist decides who to fit in | Urgent cases buried in the queue | Pre-visit Telugu voice intake that flags red-flag patients |

## Jobs to be done

- When **I or a family member suddenly feels unwell**, I want to **describe it in my own Telugu words**, so I can **decide whether to call 108, see a doctor soon, or watch at home**, without wasting money or missing danger.
- When **a household asks me whether to go to the PHC**, I (ASHA) want to **run a consistent red-flag check**, so I can **refer correctly and justify my decision**.
- When **patients call my clinic**, I want to **know who is urgent before they arrive**, so I can **prioritise without hiring more staff**.

## How we'd reach them

Channels we could plausibly get to cheaply (all ⚠️ untested):

| Channel | Segment | Cost | Notes |
|---|---|---|---|
| Owner's personal network of Telugu-speaking families | A | ₹0 | Best for 5–10 interviews and Wizard-of-Oz tests |
| Reddit r/hyderabad, r/andhra_pradesh, r/telangana; Telugu Facebook/WhatsApp community groups | A | ₹0 | Mostly urban, English-literate: **not** the core persona. Posting needs owner approval. |
| Community medicine departments at AP/TS medical colleges | B + clinical validation | ₹0 | Also the most realistic source of a **clinical advisor** |
| NGOs in AP/TS (maternal/child health, TB, elder care) | B | ₹0 | Cold email needs owner approval |
| Small clinics in the owner's area | B | ₹0 | In-person conversations |
| Telugu health YouTubers / creators | A | ₹–₹₹ | Later, only if consumer demand is proven |

**Honest assessment:** we currently have **no distribution advantage** for either segment.

## Not targeted (for now)

- Diagnosis, prescriptions, medication advice, or chronic disease management.
- Mental health crisis lines (needs a different, specialist protocol; referral only).
- Languages other than Telugu.
- Paediatric neonates and obstetric emergencies beyond "go now" red flags (high risk, needs specialist protocols).
- Urban English-fluent users (already served by English apps and general assistants).
