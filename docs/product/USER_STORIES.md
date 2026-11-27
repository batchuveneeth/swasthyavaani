# User Stories & Acceptance Criteria

_Phase 02 · swasthayavaani · 2026-11-27_

Mark each criterion as it's verified in Phase 04/05: ✅ verified · 🧪 tested automatically · 📱/🌐 needs device/browser check.

## Core

**US-1 Greeting & consent.** As an elderly user, I want the app to greet me and ask permission in Telugu, so that I know what it is and that it is not a doctor.
- Given the app loads, when the greeting screen shows, then the banner "ప్రోటోటైప్ – వైద్య సలహా కాదు" and a 108 button are visible.
- Given a Telugu voice exists, when the greeting shows, then it is spoken; given none exists, then the large text is shown and Replay is hidden.
- Given consent is asked, when I say or tap "వద్దు", then the flow continues and nothing is written to localStorage.

**US-2 Who is it for.** As a caregiver, I want to say who the patient is, so that the advice fits a child, an elderly person or a pregnant woman.
- Given the Who screen, when I say "మా అమ్మకి" or tap పెద్దవారికి, then patient = elderly and the flow moves to Describe.

**US-3 Describe by voice.** As a low-literacy user, I want to speak my symptoms in my own words, so that I don't have to type.
- Given recognition is supported, when I tap the mic and speak, then interim text appears live in the editable field.
- Given I prefer typing, when I tap the keyboard button, then the field is focused and the mic is stopped.

**US-4 Confirm what was understood.** As a user, I want to hear what the app understood, so that mistakes are caught before advice.
- Given transcript "రెండు రోజులుగా జ్వరం, తలనొప్పిగా ఉంది", when Confirm shows, then the chips are జ్వరం, తలనొప్పి, 2–3 రోజులు and the read-back is spoken.
- Given I say "కాదు", then I can re-record or edit text.
- Given I remove a chip, then that symptom is excluded from triage.

**US-5 Negation.** As a user, I want "no chest pain" to be understood as no chest pain, so that I'm not wrongly sent to an emergency.
- Given "జ్వరం ఉంది కానీ ఛాతీ నొప్పి లేదు", then fever is detected, chest pain is **not** counted, and the chest-pain follow-up is asked explicitly.

**US-6 Code-mixing and dialect spellings.** As a user who mixes English, I want "నాకు fever గా ఉంది" understood, so that I can speak naturally.
- Given "fever", "ఫీవర్", "జ్వరము" or "జ్వరం", then each maps to symptom `fever`.
- Given "తల నొప్పి" or "headache", then each maps to `headache`.

**US-7 Follow-up questions.** As a user, I want one short question at a time with big answer buttons, so that I'm not confused.
- Given duration was in the transcript, then the duration question is skipped.
- Given any question, then a తెలియదు option is available, and choosing it counts as the cautious answer.

**US-8 Emergency short-circuit.** As someone with a dangerous symptom, I want to be told to call 108 immediately, so that no time is lost.
- Given an emergency symptom in the transcript or any answer, then the Emergency screen shows without further questions.
- Given the Emergency screen, when I tap Call 108, then a `tel:108` link opens the dialer; the app never dials automatically.

**US-9 Urgent and Non-urgent guidance.** As a user, I want a clear next step for non-emergencies.
- Given severity ఎక్కువ, or over 3 days, or vomiting/diarrhoea with weakness, or fever in a child/pregnant woman → Urgent with a fictional PHC list marked SIMULATED.
- Given none of the Emergency/Urgent rules match → Non-urgent with rest/fluids/warning-sign advice and no medicine names.
- Every outcome shows "ఇది రోగ నిర్ధారణ కాదు".

**US-10 Why panel.** As an ASHA worker or judge, I want to see why a result was given, so that I can trust or challenge it.
- Given any outcome, when I open Why?, then the triggering rule and the answers that matched it are listed in the current language.

**US-11 Noise, silence and repeated failure.** As a user in a noisy home, I want help when the app can't hear me.
- Given recognition returns empty or an error, then "శబ్దం ఎక్కువగా ఉంది, నిశ్శబ్ద ప్రదేశంలో మళ్లీ చెప్పండి" is spoken/shown with Retry.
- Given 6 s of silence, then "చెప్పండి, నేను వింటున్నాను" is said once; after a second silence, tap options appear.
- Given 3 consecutive failures, then the icon grid + text input replace the mic.
- Given microphone permission is denied, then a visible message explains it and the text/grid input is shown.
- Given SpeechRecognition is unavailable, then a message explains it and the text/grid input is shown.

**US-12 Turn-taking.** As a user, I want the app not to "hear itself".
- Given the app is speaking, then recognition is stopped; it restarts only after speech ends. 🧪 (with a fake speech adapter)

**US-13 Demo mode.** As a judge who doesn't speak Telugu, I want scripted scenarios with subtitles, so that I can see every pathway quickly.
- Given the Demo panel, when I tap each of the 4 scenarios, then I reach Emergency, Urgent, Non-urgent and the negation check, each with English subtitles. 🧪 (Playwright)

**US-14 Language toggle.** As an English-speaking judge, I want an English toggle, so that I can follow the app.
- Given I toggle English, then all UI text and spoken lines switch to English.

**US-15 Summary, replay, start over.** As a user, I want to hear the advice again.
- Given the summary card, when I tap Replay or say "మళ్లీ చెప్పు", then the guidance is spoken again; Start over resets to the greeting.

**US-16 History & delete.** As a user on a shared phone, I want control over saved data.
- Given consent = yes, then each completed session is saved (max 20).
- Given I tap "Delete my data", then all SwasthyaVaani keys are removed and a confirmation is shown.

**US-17 One-command start (hackathon).** As a hackathon evaluator, I want `docker compose up` to show the app.
- Given a fresh clone with no `.env`, when I run `docker compose up --build`, then `http://localhost:3000` shows the greeting screen.

## Backlog (not in MVP)

- **US-B1** Server-side Telugu STT (Sarvam / Bhashini / IndicConformer) for browsers without `te-IN` (needs keys or self-hosting).
- **US-B2** WhatsApp voice-note or IVR channel for feature-phone and rural users.
- **US-B3** ASHA mode: patient register and a referral slip to show the PHC.
- **US-B4** Clinician-authored, versioned protocol file with vignette regression tests (validation plan T3).
- **US-B5** Real PHC directory by GPS (needs a verified data source).
- **US-B6** Offline PWA with on-device recognition where available.
