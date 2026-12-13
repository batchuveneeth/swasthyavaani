# Telugu Strings Review Sheet (`TELUGU_STRINGS.md`)

Fixed Telugu phrases live in `src/i18n/strings.ts` and `src/prescription/readAloud.ts`; the current text is there. When the AI is on, the result guidance is AI-written and checked by a guard (D-016).

**Needs native-speaker review (Dec 2026 simplification):** the home, confirm, capture, review, medicines and reminder wording was rewritten. Rows below for removed screens are historical.

## Phase W1 Additions (For Native Speaker Review)

| Key | Telugu | English Equivalent | Status |
|---|---|---|---|
| `navTriage` | లక్షణాల సహాయం | Symptom Check | Drafted (W1) |
| `navRx` | ప్రిస్క్రిప్షన్ & మందులు | Prescriptions | Drafted (W1) |
| `modeVoice` | వాయిస్ | Voice | Drafted (W1) |
| `modeText` | టైప్ | Text | Drafted (W1) |
| `modeTap` | నొక్కండి | Tap | Drafted (W1) |
| `modeLabel` | ఇన్‌పుట్ విధానం: | Input mode: | Drafted (W1) |
| `stepTextPlaceholder` | మీ జవాబు ఇక్కడ టైప్ చేయండి (ఉదా: అవును / లేదు / పిల్లలకు) | Type your answer here (e.g. yes / no / a child) | Drafted (W1) |
| `stepTextSend` | పంపండి | Send | Drafted (W1) |
| `readAloud` | చదివి వినిపించు | Read aloud | Drafted (W1) |
| `rxShellTitle` | ప్రిస్క్రిప్షన్ & మందుల సహాయి (PWA) | Prescription & Medicine Helper (PWA) | Drafted (W1) |
| `rxShellBody` | ఈ విభాగం మీ స్వంత ప్రిస్క్రిప్షన్‌ను చదివి, సరిచూసుకుని, మందుల సమయాన్ని గుర్తు చేయడానికి రూపొందించబడింది. ఇది ఎప్పుడూ మోతాదును మార్చదు లేదా మందులు సూచించదు. | This section reads back your own prescription, asks you to verify flagged fields, and reminds you of medicine times. It never changes or recommends doses. | Drafted (W1) |
| `rxNotMedical` | వైద్య సలహా కాదు · సందేహం ఉంటే దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి. | Not medical advice · Please ask your doctor or pharmacist if unsure. | Drafted (W1) |
| `rxBackendCheck` | లోకల్ సర్వర్ స్థితి తనిఖీ చేయండి | Check local backend status | Drafted (W1) |
| `rxBackendOnline` | లోకల్ సర్వర్ సిద్ధంగా ఉంది | Local backend connected | Drafted (W1) |
| `rxBackendOffline` | ఆఫ్‌లైన్ మోడ్ — లోకల్ ట్రయేజ్ మరియు ప్రిస్క్రిప్షన్ డెమో అందుబాటులో ఉన్నాయి | Offline mode — local triage & demo tools available | Drafted (W1) |

## Phase W3 Additions (Capture, Review & Read-Aloud)

| Key | Telugu | English Equivalent | Status |
|---|---|---|---|
| `rxConsentTitle` | ఫోటో గోప్యత & అనుమతి | Photo Privacy & Consent | Drafted (W3) |
| `rxConsentBody` | మీ ప్రిస్క్రిప్షన్ ఫోటో ఎన్‌క్రిప్ట్ చేయబడి లోకల్‌గా సేవ్ అవుతుంది. మీరు అనుమతిస్తేనే ఉచిత Gemini రీడర్‌కు వెళ్తుంది; లేదంటే పూర్తిగా మీ ఫోన్‌/లోకల్ సర్వర్‌లోనే చదవబడుతుంది. | Your prescription image is encrypted and stored locally. It goes to Gemini only if allowed; otherwise local-only. | Drafted (W3) |
| `rxConsentLocal` | లోకల్ మాత్రమే (క్లౌడ్ వద్దు) | Local only (no cloud) | Drafted (W3) |
| `rxConsentCloud` | క్లౌడ్ రీడర్‌ను అనుమతించు (Gemini) | Allow cloud reader (Gemini) | Drafted (W3) |
| `rxHandwritingWarn` | ముఖ్య గమనిక: చేతిరాత గుర్తింపు తప్పు కావచ్చు. ప్రతి మందును తప్పకుండా సరిచూడండి. | Honest limit: handwriting recognition can be wrong — please verify. | Drafted (W3) |
| `rxUploadBtn` | ఫోటో / PDF ఎంచుకోండి | Upload Photo / PDF | Drafted (W3) |
| `rxCameraBtn` | కెమెరా తెరవండి | Open Camera | Drafted (W3) |
| `rxTakePhoto` | ఫోటో తీయండి | Capture Photo | Drafted (W3) |
| `rxCloseCamera` | కెమెరా మూసివేయి | Close Camera | Drafted (W3) |
| `rxDemoSample` | నమూనా ప్రిస్క్రిప్షన్ (ఆఫ్‌లైన్ డెమో) | Load Sample Prescription (Demo) | Drafted (W3) |
| `rxCheckQuality` | నాణ్యత చూడండి | Check Image Quality | Drafted (W3) |
| `rxExtractBtn` | ప్రిస్క్రిప్షన్ చదవండి | Read Prescription | Drafted (W3) |
| `rxAddPage` | మరో పేజీ కలపండి | Add Page | Drafted (W3) |
| `rxRetake` | మళ్లీ తీయండి | Retake | Drafted (W3) |
| `rxQualityScore` | ఫోటో నాణ్యత: | Image quality: | Drafted (W3) |
| `rxRetakeDark` | చాలా చీకటిగా ఉంది — వెలుతురులో తీయండి | Too dark — move to brighter light | Drafted (W3) |
| `rxRetakeBlurry` | అస్పష్టంగా (బ్లర్) ఉంది — కెమెరా కదలకుండా పట్టుకోండి | Blurry — hold camera steady | Drafted (W3) |
| `rxRetakeGlare` | కాంతి మెరుపు ఉంది — ఫ్లాష్ లేకుండా తీయండి | Glare detected — avoid reflections | Drafted (W3) |
| `rxRetakeCropped` | అంచులు కట్ అయినట్లు ఉన్నాయి — పూర్తి పేజీ కనిపించేలా తీయండి | Edges look cropped — fit whole page | Drafted (W3) |
| `rxReviewTitle` | పక్కపక్కనే సరిచూసుకోండి | Side-by-Side Verification | Drafted (W3) |
| `rxFlaggedPending` | సరిచూడాల్సిన ఫీల్డ్‌లు మిగిలి ఉన్నాయి: | Flagged fields remaining: | Drafted (W3) |
| `rxConfirmField` | సరే (నిర్ధారించు) | Confirm | Drafted (W3) |
| `rxMarkUnreadable` | చదవలేము అని గుర్తించు | Mark unreadable | Drafted (W3) |
| `rxConfirmAll` | అన్నీ నిర్ధారించండి | Confirm all | Drafted (W3) |
| `rxSuggestions` | సూచనలు (మీరే ఎంచుకోండి): | Suggestions (tap to use): | Drafted (W3) |
| `rxPlausibilityWarn` | విలువ అసాధారణంగా ఉంది — దయచేసి మీ డాక్టర్‌తో నిర్ధారించుకోండి. | Unusual value — please confirm with your doctor. | Drafted (W3) |
| `rxDuplicateWarn` | ఇదే మందు మరో యాక్టివ్ ప్రిస్క్రిప్షన్‌లో కూడా ఉంది — దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌తో సరిచూడండి. | Same medicine appears in two prescriptions — check with doctor/pharmacist. | Drafted (W3) |
| `rxConfirmedTitle` | నిర్ధారించిన ప్రిస్క్రిప్షన్ | Confirmed Prescription | Drafted (W3) |
| `rxReaderUsed` | వాడిన రీడర్: | Reader used: | Drafted (W3) |
| `rxReadAll` | మొత్తం చదివి వినిపించు | Read everything aloud | Drafted (W3) |
| `rxPause` | ఆపు | Pause | Drafted (W3) |
| `rxResume` | కొనసాగించు | Resume | Drafted (W3) |
| `rxRepeat` | మళ్లీ విను | Repeat | Drafted (W3) |
| `rxSlower` | నెమ్మదిగా | Slower | Drafted (W3) |
| `rxSpeedLabel` | వేగం: | Speed: | Drafted (W3) |
| `rxNewScan` | మరో ప్రిస్క్రిప్షన్ స్కాన్ చేయండి | Scan another prescription | Drafted (W3) |
| `readAloud` templates (`src/prescription/readAloud.ts`) | `{name} {strength}, {dose}, {slots}, {food}, {days} వేసుకోండి.` / `ఈ మందు పేరు చదవలేకపోయాము. దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.` | Take `{dose}` of `{name}` ... / Ask doctor or pharmacist | Drafted (W3) |

## Phase W4 Additions (Grounded Q&A & Refusals)

| Key / Template | Telugu | English Equivalent | Status |
|---|---|---|---|
| `qaTitle` | ప్రిస్క్రిప్షన్ గురించి అడగండి | Ask About Your Prescription | Drafted (W4) |
| `qaHint` | నిర్ధారించిన మందుల గురించి మాత్రమే (ఎప్పుడు, తిన్న తర్వాతనా, ఎన్ని రోజులు) సమాధానం ఇస్తుంది. | Answers strictly from your confirmed prescription. | Drafted (W4) |
| `qaPlaceholder` | ప్రశ్న అడగండి (ఉదా: ఈ మాత్ర ఎప్పుడు వేసుకోవాలి?) | Ask a question (e.g. When should I take Paracetamol?) | Drafted (W4) |
| `qaRefusal` (`qa.ts`) | నేను మోతాదులు మార్చలేను, మందుల కలయికలు, దుష్ప్రభావాలు లేదా వ్యాధుల గురించి సలహా ఇవ్వలేను. దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి. | I cannot advise on changing doses, combining medicines, side effects, interactions, or diagnosis. Please ask your doctor or pharmacist. | Drafted (W4) |
| `qaAmbiguous` (`qa.ts`) | మీరు ఏ మందు గురించి అడుగుతున్నారు? కింద పేరు ఎంచుకోండి. | Which medicine do you mean? Please choose from the list. | Drafted (W4) |
| `qaAnswerTemplates` (`qa.ts`) | `{name}: ఉదయం, రాత్రి వేసుకోండి.` / `{name}: భోజనం తర్వాత వేసుకోండి.` / `{name}: {days} రోజులు వేసుకోండి.` / `ఈ ప్రిస్క్రిప్షన్ {doctor} గారిది.` | `{name}: take in the morning and night.` / `take after food.` / `take for {days} days.` | Drafted (W4) |

## Phase W5 Additions (Reminders, Library, Settings & Privacy)

| Key | Telugu | English Equivalent | Status |
|---|---|---|---|
| `remTitle` | మందుల రిమైండర్లు & కోర్సు | Medicine Reminders & Course | Drafted (W5) |
| `remPushExplain` | మీరు "రిమైండర్లు ఆన్ చేయండి" నొక్కితే మాత్రమే సమయానికి బ్రౌజర్ నోటిఫికేషన్లు వస్తాయి. | Notifications are sent only after you tap Enable reminders. | Drafted (W5) |
| `remPushHonesty` | గమనిక: నోటిఫికేషన్ స్వయంగా మాట్లాడదు; నొక్కి తెరిచిన తర్వాత వాణి తెలుగులో చదువుతుంది. బ్రౌజర్ మూసివేస్తే డెలివరీ OS పై ఆధారపడి ఉంటుంది. | Notifications cannot speak on their own; tap to open for Telugu read-aloud. | Drafted (W5) |
| `remEnableBtn` | రిమైండర్లు ఆన్ చేయండి | Enable reminders | Drafted (W5) |
| `remTaken` | వేసుకున్నాను | Taken | Drafted (W5) |
| `remSnooze` | 15 ని. తర్వాత గుర్తు చేయి | Remind in 15 min | Drafted (W5) |
| `remSkip` | వదిలివేయండి | Skip | Drafted (W5) |
| `remNoDoubleUp` | మిస్ అయిన మోతాదు కోసం రెండింతలు వేసుకోవద్దు — సందేహం ఉంటే డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి. | Do not double up for a missed dose — please ask your doctor or pharmacist. | Drafted (W5) |
| `remCourseComplete` | మీ మందుల కోర్సు పూర్తయింది, దయచేసి మీ డాక్టర్‌ను కలవండి. | Your course is complete, please visit your doctor. | Drafted (W5) |
| `liveReminderPrompt` (`RemindersScreen.tsx`) | ఇప్పుడు `{names}` వేసుకునే సమయం. వేసుకున్నారా? | Time to take `{names}`. Did you take it? | Drafted (W5) |
| `setWipeConfirmPrompt` | మీ ప్రిస్క్రిప్షన్లు, ఫోటోలు, రిమైండర్లు అన్నీ తొలగించాలా? "అవును" అని నిర్ధారించండి. | Delete all prescriptions, encrypted images, and reminders? Confirm yes. | Drafted (W5) |


