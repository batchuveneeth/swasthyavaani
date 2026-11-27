# Product Requirements

_Phase 02 · swasthayavaani · 2026-11-27 · status: draft for Gate 02 (combined with Gate 03)._

**Context:** this is a **hackathon Round 1 working prototype** (`../../DECISIONS.md` D-002, D-004). It is not a medical product. All triage rules are SIMULATED and not clinically validated. The full build happens at the finale.

## Vision

An elderly Telugu speaker who suddenly feels unwell can **say what is wrong in their own words and dialect**, and within three minutes **hear one clear next step**: call 108 now, see a PHC doctor soon, or rest and watch. No reading, typing or menus.

## Positioning

For **Telugu-speaking elderly, low-literacy villagers and their caregivers** who need to decide quickly how serious a symptom is, **SwasthyaVaani** is a **voice-first health guidance assistant** that turns spoken Telugu (even mixed with English) into one of three care pathways. Unlike general AI assistants and "AI doctor" apps, we **never diagnose**. Our rules are **transparent and cautious**: every result shows *why*, uncertain answers always go to the safer pathway, and 108 is one tap away on every screen.

## Ideal customer

See `../discovery/TARGET_CUSTOMERS.md`. The primary persona is **Lakshmi, 38**, a caregiver in a village near Guntur: low literacy, shared Android phone, a child with fever at 11 pm. The secondary persona is **Venkatesh, 67** (Rayalaseema dialect, doesn't type). Tertiary: **ASHA workers**, who triage on behalf of households. For the hackathon, the **judges** are also a user: they may not speak Telugu and must be able to see every pathway in under a minute.

## Value proposition

- **Speak, don't type:** Telugu voice in, Telugu voice out, with dialects and English words understood.
- **One clear next step, safely:** three pathways; cautious when unsure; 108 always visible; never a diagnosis.
- **Transparent:** a "Why?" panel shows exactly which rule and answers led to the result.

## MVP scope (MoSCoW)

| Priority | Feature | Notes / challenge |
|---|---|---|
| **Must** | Guided voice flow: greeting → consent → who → describe → confirm → follow-ups → guidance → summary | This *is* the product |
| **Must** | Browser speech recognition (`te-IN`, fallback `en-IN`) with live editable transcript, plus a **text and tap fallback** | The app is useless if voice fails and there's no fallback |
| **Must** | Spoken replies (speechSynthesis) with turn-taking (never listen while speaking) | Without turn-taking the app transcribes itself |
| **Must** | Symptom dictionary + parser: Telugu/English variants, dialect spellings, code-mixing, **negation**, duration words | Negation is a safety bug if missing |
| **Must** | Deterministic triage engine: ordered rules, "don't know" → cautious, emergency short-circuit at any step | Core safety guarantee |
| **Must** | Guidance screens for 3 tiers, each with a Why? panel, "ఇది రోగ నిర్ధారణ కాదు", and the Call 108 button (`tel:108`) | |
| **Must** | Persistent banner "ప్రోటోటైప్ – వైద్య సలహా కాదు" and a 108 button on every screen | Safety and honesty |
| **Must** | Failure handling: noise/empty/error → retry; 6-second silence nudge; 3 failures → icon grid; unsupported browser → text + grid; no Telugu voice → text only | Scored by the hackathon; real-world necessity |
| **Must** | **Demo scenarios** panel (4 scripted transcripts) with English subtitles | Judges may not speak Telugu; voice may fail on stage |
| **Must** | `docker compose up` serves the app on port 3000 with no keys and no `.env` | Hackathon hard requirement |
| **Should** | Telugu default + English toggle for all UI text | Judges; ASHA trainers. Could drop to subtitles only if time runs out |
| **Should** | Summary card with Replay and Start over; spoken "మళ్లీ చెప్పు" replays | |
| **Should** | Session history in localStorage **only after consent**, plus "Delete my data" | Shows privacy-by-design |
| **Could** | Fictional PHC list (SIMULATED) on Urgent | Low cost, adds realism |
| **Could** | Family-sharing preview (SIMULATED) behind a separate consent tap | |
| **Could** | Installable PWA / offline shell | Recognition still needs network in Chrome |
| **Won't (v1)** | Server-side STT/LLM (Sarvam, Bhashini, Gemini), accounts, backend, database | Needs keys; violates the "starts without keys" rule |
| **Won't (v1)** | Real PHC/hospital data, contacting anyone automatically, WhatsApp/IVR channel | Misleading or out of scope |
| **Won't (ever)** | Diagnosis, medicine names or doses | Safety and regulatory line |

## User journeys

1. **Emergency by voice (Venkatesh).** He opens the app; it greets him and asks for consent; he says "అవును". Who → "నాకు". Describe → he says "ఛాతీలో బరువుగా ఉంది, ఊపిరి ఆడటం లేదు". The parser detects emergency signs → the Emergency screen shows **immediately** (no follow-ups). It says "ఇది అత్యవసరం కావచ్చు. వెంటనే 108కి కాల్ చేయండి.", the Why? panel shows "ఛాతీ బరువు, ఊపిరి ఇబ్బంది", and he taps Call 108 → the phone dialer opens.
2. **Caregiver, child fever → Urgent (Lakshmi).** Who → "పిల్లలకు". Describe → "నాలుగు రోజులుగా జ్వరం". Confirm chips: జ్వరం · 4 days → "అవును". Follow-ups: breathing? "లేదు"; chest pain/dizziness? "లేదు"; duration already known (skipped); severity? "మధ్యస్థం". Rules: over 3 days → **Urgent**, plus the child-with-fever rule. She sees the fictional PHC list and the summary card.
3. **Mild, code-mixed → Non-urgent.** "నిన్నటి నుంచి కొంచెం cold, headache" → chips జలుబు, తలనొప్పి · 2–3 days → follow-ups all no/mild → **Non-urgent**, with rest/fluids advice and warning signs.
4. **Noisy and misheard → fallback.** Recognition returns empty → "శబ్దం ఎక్కువగా ఉంది…" + Retry. Silence for 6 s → "చెప్పండి, నేను వింటున్నాను". A third failure → icon grid; she taps 🤒 జ్వరం and the flow continues with tap answers.
5. **Judge, no Telugu, desktop Chrome without a Telugu voice.** The judge opens localhost:3000, toggles English, taps Demo → "Negation check" ("జ్వరం ఉంది కానీ ఛాతీ నొప్పి లేదు"). Chips show fever only and the app asks "Do you have chest pain?". The judge taps through to the result and sees the Why? panel. All four tiers can be shown in under a minute.

## Functional requirements

- **FR1** On load, show the greeting screen with banner and 108 button. Speak the greeting if a Telugu voice exists; otherwise show large text.
- **FR2** Consent: Yes → history may be saved; No → the flow continues and nothing is written to storage.
- **FR3** Who: four options (me / child / elderly / pregnant woman), by voice or tap.
- **FR4** Capture: a mic button starts recognition (`te-IN`, or `en-IN` if chosen). The live interim transcript appears in an editable field. A keyboard button focuses the field.
- **FR5** Parse the transcript into symptoms (IDs), negated symptoms, duration bucket, severity and uncertain matches. Normalisation: Unicode NFC, remove ZWJ/ZWNJ, lowercase Latin, collapse spaces, strip punctuation.
- **FR6** Confirm: read back detected symptoms and duration; show removable chips. No → re-record or edit text. If any emergency symptom is detected → go straight to Emergency.
- **FR7** Negated symptoms are not counted; for negated emergency symptoms the app asks the matching follow-up explicitly.
- **FR8** Follow-ups (breathing; chest pain/heaviness/dizziness/fainting; duration; severity) are asked one at a time with a తెలియదు option. Any question already answered by the transcript is skipped.
- **FR9** Triage: rules evaluated in order Emergency → Urgent → Non-urgent; first match wins; "don't know" counts as the cautious answer for that question. Output = tier + list of reasons.
- **FR10** The guidance screen speaks and shows the tier message, the Why? panel, the disclaimer and tier-specific actions (108 / PHC list / home-care advice). No medicine names anywhere.
- **FR11** Summary card shows patient, symptoms, duration, severity, tier and next step, with Replay and Start over.
- **FR12** Turn-taking: recognition is stopped before any speech starts and resumes only after it ends.
- **FR13** Failure handling as specified in `../architecture/UI_UX_SPECIFICATION.md` → Error states: noise/empty/error, silence 6 s, 3 consecutive failures, low confidence (0 < c < 0.6 → confirm), unsupported recognition, no Telugu voice, mic permission denied.
- **FR14** Spoken yes/no/don't-know is accepted wherever buttons are shown (అవును, సరే, yes, ok / కాదు, వద్దు, లేదు, no / తెలియదు, don't know).
- **FR15** Demo scenarios panel injects 4 scripted transcripts into Confirm, with English subtitles.
- **FR16** Language toggle switches all UI strings and spoken text between Telugu and English.
- **FR17** History is saved to localStorage only after consent (max 20 sessions). "Delete my data" removes all app keys.
- **FR18** The app makes no network requests of its own (no analytics, no APIs, no external fonts).

## Non-functional requirements

- **Hackathon delivery:** public GitHub repo; `docker compose up --build` serves the app at `http://localhost:3000`; starts with no `.env` and no keys; ≥ 300 lines of our own code (target ~1,000 + tests).
- **Platforms:** latest Chrome on Android and desktop (primary); Edge (Chromium). Safari and Firefox get the text/tap fallback if recognition is missing.
- **Performance:** first load ≤ 300 KB gzipped JS+CSS, excluding the font; interactive in < 2 s on desktop broadband.
- **Accessibility:** WCAG 2.2 AA; touch targets ≥ 64 px; never colour alone; `lang` attributes; screen-reader live regions.
- **Privacy:** no server; no data leaves the device except audio sent by the browser to its own speech service (disclosed in consent); storage only after consent.
- **Safety:** every result carries the disclaimer; the engine is deterministic and unit-tested, with zero tolerance for emergency under-triage on the test vignettes.
- **Cost:** ₹0 to run (static files).

## Success metrics

Hackathon (from the submission brief):
- `docker compose up` starts and port 3000 shows the app with no keys → **pass/fail, must pass**.
- The demo video (≤ 3 min) shows all 3 tiers + one failure fallback.

Product (from `../discovery/VALIDATION_PLAN.md`, measured later):
- Safety: **0** emergency under-triage and **≥ 80%** agreement with doctors on 30 vignettes (T3).
- Usability: **≥ 70%** of elderly testers finish by voice alone in < 3 min (T4).
- Understanding: **≥ 80%** correct teach-back of the next step (T4).
- Speech: **≥ 85%** key-symptom accuracy on 30 dialect phrases with browser `te-IN` (T2).

## Related
`USER_STORIES.md` · `MONETIZATION.md` · `HACKATHON_PROMPT.md` · `HACKATHON_IMPACT.md` · `../../ROADMAP.md`
