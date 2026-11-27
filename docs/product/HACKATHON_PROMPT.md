# Hackathon Submission Prompt

_swasthayavaani · updated 2026-11-27 · status: ready for owner review_

This is the prompt the team submits. An AI check reads it, and then it is given to an AI app builder (see `DECISIONS.md` D-002).

## Submission rules and how this prompt meets them

| Rule (from the hackathon brief) | How the prompt covers it |
|---|---|
| **80–800 words** | **746 words** (`wc -w`); 750 when "/" and "–" are counted as word breaks. That leaves about 50 words of margin. **Re-count after any edit.** |
| Real prompt someone could give an AI app builder | Opens with "Build SwasthyaVaani: a mobile-first, single-page web prototype…" and names the stack (Web Speech API, speechSynthesis, localStorage, no backend) |
| **Users:** who they are, languages and accents | USERS: elderly / low-literacy / caregivers / ASHAs; AP + Telangana; **Telangana, Coastal Andhra, Rayalaseema accents**; Telugu–English code-mixing with examples |
| **Voice flow, step by step: what people say and what the product says or shows back** (weighted most) | VOICE FLOW steps 1–7. Each step gives the exact **App says** line, an example **User says** line, and what is **shown** (buttons, chips, cards). Also covers turn-taking and spoken yes/no. |
| **When things go wrong:** noise, accents, mixed languages, misheard input (weighted second) | WHEN THINGS GO WRONG has one line each for **noise**, **accents**, **mixed languages** and **misheard input**, plus negation, silence, three failures in a row, no recognition and no Telugu voice |
| **Buildable:** two builders produce nearly the same prototype | Fixed question order and wording; answer options listed; ordered first-match rules; explicit thresholds (6 s silence, confidence < 0.6, 3 failures); a named symptom dictionary; demo inputs listed |

## Before submitting

- [ ] A native Telugu speaker proofreads every Telugu string.
- [ ] Re-count words after any change (`wc -w`). The hard limit is 800.
- [ ] Test `te-IN` recognition and Telugu speech output on the demo device (Android Chrome is most likely to support both). Demo mode is the fallback.
- [ ] Wispr Flow was dropped to save words. Add it back (about 25 words) only if it is a hackathon requirement.

## What was cut to fit 800 words

The original draft (~1,500 words) was cut by removing repetition and lower-value detail:
- the long consent paragraph, now one sentence;
- Tele-MANAS and self-harm handling;
- some emergency signs (confusion, one-sided weakness, burns/injury, pregnancy bleeding, drowsy child);
- the family-sharing preview;
- the English-translation-of-all-speech rule (Demo mode now has English subtitles);
- the accessibility attributes (`lang`, `aria-live`).

None of these are in the scoring criteria. Add any of them back only while staying under 800 words.

## The prompt

```
Build SwasthyaVaani: a mobile-first, single-page web prototype of a Telugu voice-first health guidance assistant. No login, no backend. Use the Web Speech API (SpeechRecognition or webkitSpeechRecognition, lang te-IN, fallback en-IN) and speechSynthesis. Keep all UI text in one Telugu/English strings table. Label simulated features "SIMULATED". Every screen shows a banner "ప్రోటోటైప్ – వైద్య సలహా కాదు" and a red 📞 108 button (tel:108, opens the dialer only when tapped).

USERS
Elderly and low-literacy Telugu speakers in rural and semi-urban Andhra Pradesh and Telangana, plus family members and ASHA workers speaking for a patient. Accents: Telangana, Coastal Andhra, Rayalaseema. They mix English words: "నాకు fever గా ఉంది", "BP ఎక్కువైంది". Telugu default, English toggle. Buttons at least 64px with icon and label, high contrast, Noto Sans Telugu. Every prompt is spoken and shown.

VOICE FLOW
Turn-taking: stop recognition while the app speaks; restart when speech ends. Show the live transcript in an editable field. Every yes/no accepts voice (అవును, సరే, yes / కాదు, వద్దు, no) or a tap.
1. Greeting. App says: "నమస్కారం, నేను స్వాస్థ్యవాణి. నేను డాక్టర్‌ని కాను, సరైన వైద్యం దగ్గరికి చేరడానికి సహాయం చేస్తాను. మీ మాటలను బ్రౌజర్ గుర్తిస్తుంది. మీ వివరాలు సేవ్ చేయవచ్చా?" User says "అవును" or "వద్దు". No still continues, saving nothing.
2. Who. App: "ఈ ఇబ్బంది ఎవరికి?" User: "మా అమ్మకి". Buttons: నాకు / పిల్లలకు / పెద్దవారికి / గర్భిణీ స్త్రీకి.
3. Describe. App: "మీ ఇబ్బంది మీ మాటల్లో చెప్పండి." Giant mic button, smaller keyboard button. User: "రెండు రోజులుగా జ్వరం, తలనొప్పిగా ఉంది."
4. Confirm. App reads back detected symptoms and duration: "జ్వరం, తలనొప్పి, రెండు రోజులుగా. సరేనా?" Shown as removable chips. On No: re-record or edit text. If an emergency sign is detected, jump straight to Emergency.
5. Follow-ups, one at a time, voice or large buttons, always with "తెలియదు" (don't know). Skip anything already answered:
(a) "ఊపిరి ఆడటం కష్టంగా ఉందా?"
(b) "ఛాతీ నొప్పి, బరువు, కళ్ళు తిరగడం ఉందా?"
(c) "ఎప్పటి నుంచి?" ఈరోజు / 2–3 రోజులు / 3 రోజులకు పైగా ("నిన్నటి నుంచి" maps to 2–3 days)
(d) "ఎంత ఇబ్బందిగా ఉంది?" తక్కువ / మధ్యస్థం / ఎక్కువ
6. Guidance. SIMULATED rules, checked in order; first match wins; "don't know" counts as the cautious answer.
🚨 Emergency (red): breathing difficulty, chest pain or heaviness (గుండెలో బరువు), fainting, unconsciousness, seizure (ఫిట్స్), heavy bleeding, face droop, slurred speech, snake bite (పాము కాటు), pesticide swallowed (పురుగుల మందు). Says: "ఇది అత్యవసరం కావచ్చు. వెంటనే 108కి కాల్ చేయండి." Large Call 108 button.
⚠️ Urgent (orange): severity ఎక్కువ, over 3 days, vomiting or diarrhoea with weakness, or fever in a child or pregnant woman. Says: "త్వరగా దగ్గరలోని ప్రాథమిక ఆరోగ్య కేంద్రంలో డాక్టర్‌ని కలవండి." Shows a fictional PHC list (SIMULATED).
✅ Non-urgent (green): everything else. Says: "విశ్రాంతి తీసుకోండి, నీళ్లు ఎక్కువగా తాగండి. లక్షణాలు ఎక్కువైతే డాక్టర్‌ని కలవండి."
Every outcome ends with "ఇది రోగ నిర్ధారణ కాదు", shows a "Why?" panel naming the rule that fired, and never names medicines.
7. Summary card: patient, symptoms, duration, severity, next step, with Replay and Start over buttons. Saying "మళ్లీ చెప్పు" replays the guidance.

WHEN THINGS GO WRONG
Noise, empty result or recognition error: say "శబ్దం ఎక్కువగా ఉంది, నిశ్శబ్ద ప్రదేశంలో మళ్లీ చెప్పండి" and show Retry.
Accents and spelling variants: match against a symptom dictionary of dialect variants and transliterations, ignoring spaces and suffixes like గా or ఉంది: జ్వరం/జ్వరము/fever/ఫీవర్; తలనొప్పి/తల నొప్పి/headache; కడుపు నొప్పి/stomach pain; దగ్గు/cough; వాంతులు/vomiting; ఊపిరి ఆడటం లేదు/breathing problem.
Mixed languages: English words map to the same symptoms; keep the Telugu context.
Misheard input: never act on a partial or uncertain match; ask instead, e.g. "జ్వరమా, నొప్పా?" If the browser reports confidence above 0 and below 0.6, confirm before using the result.
Negation: a symptom next to లేదు, లేవు, no or not is not counted; ask "మీకు ఛాతీ నొప్పి ఉందా?"
Silence: after 6 seconds say "చెప్పండి, నేను వింటున్నాను"; after a second silence, show tap options.
Three failures in a row: switch to an icon grid (fever, headache, cough, stomach pain, vomiting, chest pain, breathing trouble, injury) plus text input.
No speech recognition: show the text box and icon grid with an explanation. No Telugu voice: show large text and hide Replay.

DEMO MODE
"Demo scenarios (SIMULATED)" buttons inject a transcript with English subtitles: "ఛాతీలో నొప్పి, ఊపిరి ఆడటం లేదు" (Emergency); "నాలుగు రోజులుగా జ్వరం, చాలా నీరసం" (Urgent); "నిన్నటి నుంచి జలుబు, కొంచెం తలనొప్పి" (Non-urgent); "జ్వరం ఉంది కానీ ఛాతీ నొప్పి లేదు" (negation).

PRIVACY
Save to localStorage only after consent, with a "Delete my data" button. Never diagnose, prescribe, or claim anyone was contacted.

SUCCESS
An elderly Telugu speaker completes the flow by voice alone and knows the next step. A judge who doesn't speak Telugu can run every tier through Demo mode in under a minute.
```
