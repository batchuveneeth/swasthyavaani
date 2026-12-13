import type { NoticeId, QuestionId } from '../domain/flow'
import { SYMPTOM_BY_ID } from '../domain/symptoms'
import type { DemoId, Duration, Lang, Patient, Severity, SymptomId, Tier } from '../domain/types'

/** Every user-facing string exists in Telugu (default) and English. */
export type Dict = { te: string; en: string }

const UI = {
  noAgain: { te: 'కాదు, మళ్లీ చెప్తాను', en: 'No, I will say it again' },
  homeSpoken: { te: 'ఒంట్లో బాగోలేకపోతే మొదటి బటన్ నొక్కండి. మందుల చీటీ చదవడానికి రెండో బటన్ నొక్కండి.', en: 'If you feel unwell, tap the first button. To have a prescription read to you, tap the second button.' },
  homeRx: { te: 'మందుల చీటీ చదవండి', en: 'Read my prescription' },
  homeHelp: { te: 'నాకు ఒంట్లో బాగోలేదు', en: 'I feel unwell' },
  banner: { te: 'ప్రోటోటైప్ – వైద్య సలహా కాదు', en: 'Prototype – not medical advice' },
  simulated: { te: 'SIMULATED', en: 'SIMULATED' },
  call108: { te: '108కి కాల్ చేయండి', en: 'Call 108' },
  langSwitchLabel: { te: 'Switch to English', en: 'తెలుగులోకి మార్చండి' },
  demo: { te: 'డెమో', en: 'Demo' },
  greeting: { te: 'నమస్తే. మీకు ఏం సహాయం కావాలి?', en: 'Hello. How can I help you?' },
  whoQ: { te: 'ఈ ఇబ్బంది ఎవరికి?', en: 'Who is unwell?' },
  describeQ: { te: 'మీ ఇబ్బంది మీ మాటల్లో చెప్పండి.', en: 'Tell me the problem in your own words.' },
  micSpeak: { te: 'మాట్లాడండి', en: 'Speak' },
  micListening: { te: 'వింటున్నాను… ఆపడానికి నొక్కండి', en: 'Listening… tap to stop' },
  transcriptPlaceholder: { te: 'లేదా ఇక్కడ టైప్ చేయండి', en: 'Or type here' },
  continue: { te: 'ముందుకు', en: 'Continue' },
  gridTitle: { te: 'లేదా మీ ఇబ్బందిని నొక్కండి', en: 'Or tap your problem' },
  confirmQ: { te: 'నేను సరిగ్గా అర్థం చేసుకున్నానా?', en: 'Did I understand correctly?' },
  confirmIsRight: { te: 'సరేనా?', en: 'Is that right?' },
  painUnclear: { te: 'నొప్పి (ఎక్కడో చెప్పలేదు)', en: 'Pain (place not said)' },
  negatedLabel: { te: '"లేదు" అన్నవి:', en: 'You said no to:' },
  yes: { te: 'అవును', en: 'Yes' },
  no: { te: 'కాదు', en: 'No' },
  clarifyQ: { te: 'నొప్పి ఎక్కడ ఉంది?', en: 'Where is the pain?' },
  clarifyOther: { te: 'వేరే చోట', en: 'Somewhere else' },
  disclaimer: { te: 'ఇది రోగ నిర్ధారణ కాదు.', en: 'This is not a diagnosis.' },
  misheard: { te: 'నేను అలా చెప్పలేదు', en: 'That’s not what I said' },
  warningTitle: { te: 'ఇవి కనిపిస్తే వెంటనే 108కి కాల్ చేయండి', en: 'Call 108 at once if you see any of these' },
  replay: { te: 'మళ్లీ వినండి', en: 'Listen again' },
  restart: { te: 'మళ్లీ మొదలు', en: 'Start over' },
  demoTitle: { te: 'డెమో దృశ్యాలు (SIMULATED)', en: 'Demo scenarios (SIMULATED)' },
  demoHint: { te: 'మైక్ లేకుండా ప్రతి మార్గాన్ని చూడండి', en: 'See every pathway without a microphone' },
  close: { te: 'మూసివేయి', en: 'Close' },
  brandSub: { te: 'SwasthyaVaani', en: 'SwasthyaVaani' },
  workspaceSymptoms: { te: 'ఆరోగ్య సహాయం', en: 'Get help' },
  navPrescriptions: { te: 'మందుల చీటీ', en: 'Prescription' },
  micDockTitle: { te: 'మైక్ నొక్కి చెప్పండి', en: 'Tap mic to speak' },
  progressLabel: { te: 'పురోగతి', en: 'Progress' },
  retry: { te: 'మళ్లీ ప్రయత్నించండి', en: 'Retry' },
  showPictures: { te: 'బొమ్మలతో ఎంచుకోండి', en: 'Choose from pictures' },
  hidePictures: { te: 'బొమ్మలు దాచు', en: 'Hide pictures' },
  tapMic: { te: 'మైక్ నొక్కి మాట్లాడండి', en: 'Tap the mic and speak' },
  listenNow: { te: 'వినండి', en: 'Listen' },
  teleManas: {
    te: 'మానసిక ఆరోగ్య సహాయం: Tele-MANAS 14416 (ఉచితం, 24 గంటలు)',
    en: 'Mental health support: Tele-MANAS 14416 (free, 24×7)',
  },
  aiThinking: { te: 'ఒక్క క్షణం…', en: 'One moment…' },
  voiceMissing: { te: 'ఈ పరికరంలో తెలుగు వాయిస్ లేదు – దయచేసి చదవండి.', en: 'No English voice on this device – please read the text.' },
  call108Compact: { te: '108 కాల్', en: 'Call 108' },
  prevQuestion: { te: 'వెనక్కి', en: 'Back' },
  rxAskTitle: { te: 'ఈ చీటీ గురించి అడగండి', en: 'Ask about this prescription' },
  rxAskPrompt: { te: 'ఈ మందుల గురించి మీ ప్రశ్న అడగండి.', en: 'Ask me your question about these medicines.' },
  rxAskMore: { te: 'ఇంకేమైనా అడగండి. లేకపోతే "చాలు" అనండి.', en: 'Ask another question, or say "stop".' },
  rxAskPlaceholder: { te: 'మీ ప్రశ్న', en: 'Your question' },
  rxAskSend: { te: 'అడగండి', en: 'Ask' },
  rxAskWhen: { te: 'ఎప్పుడు వేసుకోవాలి?', en: 'When do I take them?' },
  rxAskFood: { te: 'భోజనం ముందా, తర్వాతా?', en: 'Before or after food?' },
  rxAskDays: { te: 'ఎన్ని రోజులు వాడాలి?', en: 'For how many days?' },
  rxAskFor: { te: 'ఈ మందులు దేనికి?', en: 'What are these medicines for?' },
  rxAskNoFood: { te: 'భోజనం గురించి చీటీలో రాయలేదు. డాక్టర్‌ను అడగండి.', en: 'The prescription does not say about food. Please ask your doctor.' },
  rxAskDoctor: { te: 'ఇది మీ డాక్టర్‌ను లేదా మందుల షాపులో ఫార్మసిస్ట్‌ను అడగండి. వారిని అడగకుండా మందు మార్చకండి, ఆపకండి.', en: 'Please ask your doctor or pharmacist about this. Do not change or stop a medicine without asking them.' },
  rxAskEmergency: { te: 'ఇది అత్యవసరం కావచ్చు. వెంటనే 108కి కాల్ చేయండి.', en: 'This may be an emergency. Call 108 now.' },
  rxAskFailed: { te: 'ఇప్పుడు సమాధానం దొరకలేదు. మళ్లీ అడగండి, లేదా మీ డాక్టర్‌ను అడగండి.', en: 'I could not get an answer now. Try again, or ask your doctor.' },
  rxAskConsent: { te: 'దీనికి Google Gemini సహాయం కావాలి. మీ ప్రశ్న, మందుల వివరాలు మాత్రమే పంపుతాము; పేరు, ఫోటో పంపము. పంపమంటారా?', en: 'I need Google Gemini for this. Only your question and the medicine details are sent, not your name or photo. May I send them?' },
  rxConsentStore: { te: 'నా చీటీ ఫోటో, మందుల వివరాలు ఈ యాప్‌లో భద్రపరచడానికి, చదివి వినిపించేందుకు చీటీలోని వివరాలను Sarvam AIకి పంపడానికి ఒప్పుకుంటున్నాను. ఎప్పుడైనా తొలగించవచ్చు.', en: 'I agree to keep my prescription photo and medicine details in this app, and to send the prescription text to Sarvam AI so it can be read aloud. I can delete what is saved here any time.' },
  rxVConsent: { te: 'మీ చీటీ ఫోటోను, మందుల వివరాలను ఈ యాప్‌లో భద్రపరచమంటారా? చదివి వినిపించేందుకు చీటీలోని వివరాలు సర్వం ఏఐకి వెళ్తాయి. ఎప్పుడైనా తొలగించవచ్చు. "అవును" లేదా "కాదు" అనండి.', en: 'May I keep your prescription photo and medicine details in this app? To read it aloud, the prescription text goes to Sarvam AI. You can delete them any time. Say "yes" or "no".' },
  rxConsentNeeded: { te: 'సరే. మీరు ఒప్పుకుంటేనే చీటీ చదవగలను.', en: 'All right. I can read a prescription only if you agree.' },
  rxStoredNote: { te: 'ఫోటోలు తాళం వేసి (encrypted) భద్రపరచాం. తొలగిస్తే ఫోటో, మందులు, రిమైండర్లు అన్నీ పోతాయి.', en: 'Photos are stored encrypted. Deleting removes the photo, medicines and reminders.' },
  rxLibraryTitle: { te: 'నా చీటీలు', en: 'My prescriptions' },
  rxLibraryEmpty: { te: 'ఇంకా చీటీలు లేవు. కొత్త చీటీ చదవమంటారా?', en: 'No prescriptions yet. Shall I read a new one?' },
  rxVLibrary: { te: 'ఇవి మీ చీటీలు. మొదటిది తెరవమంటారా?', en: 'These are your prescriptions. Shall I open the first one?' },
  rxDelete: { te: 'తొలగించు', en: 'Delete' },
  rxDeleteAsk: { te: 'ఈ చీటీని పూర్తిగా తొలగించమంటారా? తిరిగి రాదు.', en: 'Delete this prescription for good? It cannot be brought back.' },
  rxDeleteFailed: { te: 'తొలగించలేకపోయాం. ఇంటర్నెట్ చూసి మళ్లీ ప్రయత్నించండి.', en: 'Could not delete. Check the connection and try again.' },
  rxPhoto: { te: 'చీటీ ఫోటో', en: 'Prescription photo' },
  rxNotMedical: { te: 'సందేహం ఉంటే డాక్టర్‌ను అడగండి.', en: 'If unsure, ask your doctor.' },
  rxConsentCloud: { te: 'ఫోటోను Google Geminiకి పంపి చదివించండి (మీ ఇష్టం)', en: 'Let Google Gemini read the photo (your choice)' },
  rxUploadBtn: { te: 'ఫోన్‌లోని ఫోటో ఎంచుకోండి', en: 'Choose a photo' },
  rxTakePhoto: { te: 'ఫోటో తీయండి', en: 'Take a photo' },
  rxExtractBtn: { te: 'చీటీ చదవండి', en: 'Read it' },
  rxAddPage: { te: 'మరో పేజీ కలపండి', en: 'Add Page' },
  rxRetake: { te: 'మళ్లీ తీయండి', en: 'Retake' },
  rxRetakeDark: { te: 'చాలా చీకటిగా ఉంది — వెలుతురులో తీయండి', en: 'Too dark — move to brighter light' },
  rxRetakeBlurry: { te: 'అస్పష్టంగా (బ్లర్) ఉంది — కెమెరా కదలకుండా పట్టుకోండి', en: 'Blurry — hold camera steady' },
  rxRetakeGlare: { te: 'కాంతి మెరుపు ఉంది — ఫ్లాష్ లేకుండా తీయండి', en: 'Glare detected — avoid harsh reflections' },
  rxRetakeCropped: {
    te: 'అంచులు కట్ అయినట్లు ఉన్నాయి — పూర్తి పేజీ కనిపించేలా తీయండి',
    en: 'Edges look cropped — fit the whole page in frame',
  },
  rxReviewTitle: { te: 'మందులు సరిగ్గా ఉన్నాయా? చూడండి', en: 'Please check the medicines' },
  rxFlaggedPending: { te: 'సరిచూడాల్సినవి:', en: 'Left to check:' },
  rxConfirmField: { te: 'సరే', en: 'Correct' },
  rxMarkUnreadable: { te: 'చదవలేను', en: 'Can’t read' },
  rxConfirmAll: { te: 'అన్నీ సరిగ్గా ఉన్నాయి', en: 'All correct' },
  rxSuggestions: { te: 'సూచనలు (మీరే ఎంచుకోండి):', en: 'Suggestions (tap to use):' },
  rxPlausibilityWarn: {
    te: 'విలువ అసాధారణంగా ఉంది — దయచేసి మీ డాక్టర్‌తో నిర్ధారించుకోండి.',
    en: 'Unusual value — please confirm with your doctor.',
  },
  rxDuplicateWarn: {
    te: 'ఇదే మందు మరో యాక్టివ్ ప్రిస్క్రిప్షన్‌లో కూడా ఉంది — దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌తో సరిచూడండి.',
    en: 'The same medicine appears in two prescriptions — please check with your doctor or pharmacist.',
  },
  rxConfirmedTitle: { te: 'మీ మందులు', en: 'Your medicines' },
  rxReadAll: { te: 'అన్నీ చదివి వినిపించు', en: 'Read all aloud' },
  rxNewScan: { te: 'కొత్త చీటీ', en: 'New prescription' },
  tabScan: { te: 'చీటీ', en: 'Prescription' },
  tabReminders: { te: 'రిమైండర్లు', en: 'Reminders' },
  remTitle: { te: 'మందుల రిమైండర్లు', en: 'Medicine reminders' },
  remEnableBtn: { te: 'రిమైండర్లు ఆన్ చేయండి', en: 'Enable reminders' },
  remFireDemo: { te: 'డెమో: రిమైండర్', en: 'Demo: reminder' },
  remPushEnabled: { te: 'రిమైండర్లు ఆన్ అయ్యాయి. యాప్ తెరిచి ఉంచండి.', en: 'Reminders are on. Keep the app open.' },
  remInTabFallback: { te: 'నోటిఫికేషన్లు రావు. రిమైండర్ల కోసం యాప్ తెరిచి ఉంచండి.', en: 'Notifications are off. Keep the app open for reminders.' },
  remTaken: { te: 'వేసుకున్నాను', en: 'Taken' },
  remSkip: { te: 'వద్దు', en: 'Skip' },
  remMissed: { te: 'మర్చిపోయినవి', en: 'Missed' },
  remPending: { te: 'వేసుకోవాలి', en: 'To take' },
  remNoDoubleUp: {
    te: 'మిస్ అయిన మోతాదు కోసం రెండింతలు వేసుకోవద్దు — సందేహం ఉంటే డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.',
    en: 'Do not double up for a missed dose — please ask your doctor or pharmacist.',
  },
  remRefillSoon: { te: 'మందు త్వరలో అయిపోతుంది — రీఫిల్ చూసుకోండి', en: 'Running low — plan a refill soon' },
  remCourseComplete: {
    te: 'మీ మందుల కోర్సు పూర్తయింది, దయచేసి మీ డాక్టర్‌ను కలవండి.',
    en: 'Your course is complete, please visit your doctor.',
  },
  remTimeSkipEnd: { te: 'డెమో: కోర్సు చివరికి వెళ్ళు', en: 'Demo: Time-skip to course end' },
  remSosTitle: { te: 'అవసరమైతేనే వేసుకునేవి', en: 'Only when needed' },
  demoRxBtn: { te: 'ప్రిస్క్రిప్షన్ పూర్తి కథ డెమో (ఆఫ్‌లైన్)', en: 'Prescription Full Story Demo (Offline)' },
  demoRxSub: {
    te: 'కెమెరా, మైక్, ఇంటర్నెట్ లేకుండా: సమీక్ష → తెలుగు చదువు → 3 ప్రశ్నలు → రిమైండర్ → కోర్సు పూర్తి',
    en: 'No camera, mic, or internet: Review → Read aloud → 3 Q&A → Reminder → Course complete',
  },
  demoGuideTitle: {
    te: 'స్క్రిప్టెడ్ ఆఫ్‌లైన్ డెమో మోడ్ (ఇంటర్నెట్ లేదు)',
    en: 'Scripted Offline Demo Mode (Zero Network)',
  },
  rxCaptureTitle: { te: 'మందుల చీటీ ఫోటో', en: 'Photo of your prescription' },
  rxPage: { te: 'పేజీ', en: 'Page' },
  rxCheckThis: { te: 'సరిచూడండి', en: 'Check this' },
  rxHeaderCard: { te: 'చీటీ వివరాలు', en: 'Prescription details' },
  rxFDoctor: { te: 'డాక్టర్', en: 'Doctor' },
  rxFClinic: { te: 'క్లినిక్', en: 'Clinic' },
  rxFDate: { te: 'తేదీ', en: 'Date' },
  rxFPatient: { te: 'పేషెంట్', en: 'Patient' },
  rxFAge: { te: 'వయసు', en: 'Age' },
  rxFDiagnosis: { te: 'చీటీలో రాసిన సమస్య', en: 'Diagnosis (printed)' },
  rxFName: { te: 'మందు', en: 'Medicine' },
  rxFStrength: { te: 'మోతాదు బలం', en: 'Strength' },
  rxFForm: { te: 'రకం', en: 'Form' },
  rxFDose: { te: 'మోతాదు', en: 'Dose' },
  rxFFreq: { te: 'ఎప్పుడెప్పుడు', en: 'How often' },
  rxFFood: { te: 'భోజనం', en: 'Food' },
  rxFDays: { te: 'ఎన్ని రోజులు', en: 'Days' },
  rxFInstr: { te: 'సూచనలు', en: 'Instructions' },
  rxVCapture: { te: 'చీటీని ఫోటో తీయడానికి "ఫోటో" అనండి. ఫోన్‌లో ఉన్న ఫోటో కావాలంటే "అప్‌లోడ్" అనండి.', en: 'Say "photo" to take a photo of your prescription. To use one from your phone, say "upload".' },
  rxVPick: { te: 'ఫోటోలు తెరవడానికి స్క్రీన్‌పై ఒక్కసారి నొక్కండి.', en: 'Tap the screen once to open your photos.' },
  rxVCamera: { te: 'చీటీ మొత్తం కనపడేలా పెట్టి, "తీయండి" అనండి.', en: 'Hold the whole prescription in view and say "take".' },
  rxVCloud: { te: 'ఫోటోను Google Gemini కి పంపి చదివించమంటారా? "అవును" లేదా "కాదు" అనండి. ఫోటో మళ్లీ తీయాలంటే "మళ్లీ" అనండి.', en: 'May I send the photo to Google Gemini to read it? Say "yes" or "no". Say "again" to retake the photo.' },
  rxVReading: { te: 'చీటీ చదువుతున్నాను. కొంచెం ఆగండి.', en: 'Reading your prescription. Please wait.' },
  rxVIsRight: { te: 'ఇది సరిగ్గా ఉందా? "అవును" లేదా "కాదు" అనండి.', en: 'Is this right? Say "yes" or "no".' },
  rxVCannotRead: { te: 'చదవలేకపోయాను', en: 'could not be read' },
  rxVFix: { te: 'తప్పు ఉన్న చోట నొక్కి మార్చండి. వేసుకునే సమయం తప్పయితే, "ఉదయం, రాత్రి" లాగా చెప్పండి. తెలియకపోతే "చదవలేను" అనండి.', en: 'Tap what is wrong and change it. If the timing is wrong, say it, like "morning and night". If you are not sure, say "can’t read".' },
  rxVSave: { te: 'ఈ మందులను సేవ్ చేయమంటారా? "అవును" అనండి.', en: 'Shall I save these medicines? Say "yes".' },
  rxVAfterRead: { te: 'మందుల సమయానికి గుర్తు చేయమంటారా? "అవును" అనండి. ఏమైనా అడగాలంటే "ప్రశ్న" అనండి.', en: 'Shall I remind you when it is time? Say "yes". To ask something, say "question".' },
  remVAsk: { te: 'వేసుకున్నారా? "వేసుకున్నాను", "తర్వాత" లేదా "వద్దు" అనండి.', en: 'Did you take it? Say "taken", "later" or "skip".' },
  remVNext: { te: 'తర్వాతి మందు', en: 'Next medicine' },
  remVWill: { te: 'ఆ సమయానికి గుర్తు చేస్తాను. యాప్ తెరిచి ఉంచండి.', en: 'I will remind you then. Keep the app open.' },
  remVNow: { te: 'మందు వేసుకునే సమయం అయింది', en: 'It is time for your medicine' },
  rxStop: { te: 'ఆపు', en: 'Stop' },
  remDay: { te: 'రోజు', en: 'Day' },
  remAsk: { te: 'వేసుకున్నారా?', en: 'Did you take it?' },
  remLater: { te: 'తర్వాత', en: 'Later' },
  remSkipped: { te: 'వద్దన్నారు', en: 'Skipped' },
  editText: { te: 'మార్చండి', en: 'Edit' },
  rxNoMeds: { te: 'మందులు చదవలేకపోయాం. మళ్లీ ఫోటో తీయండి లేదా మందును మీరే జోడించండి.', en: 'No medicines could be read. Retake the photo or add the medicine yourself.' },
} satisfies Record<string, Dict>

export type UiKey = keyof typeof UI

const FIXED_TEXTS = new Set(Object.values(UI).flatMap((d) => [d.te, d.en]))
/** The app's own wording, with nothing personal in it. */
export const isFixedText = (text: string) => FIXED_TEXTS.has(text) && !text.includes('{')

export function t(lang: Lang, key: UiKey, params: Record<string, string | number> = {}): string {
  return UI[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`))
}

export const PATIENT_LABELS: Record<Patient, Dict & { icon: string }> = {
  self: { icon: '🙋', te: 'నాకు', en: 'Me' },
  child: { icon: '🧒', te: 'పిల్లలకు', en: 'A child' },
  elderly: { icon: '👵', te: 'పెద్దవారికి', en: 'An elderly person' },
  pregnant: { icon: '🤰', te: 'గర్భిణీ స్త్రీకి', en: 'A pregnant woman' },
}

export const QUESTIONS: Record<QuestionId, Dict> = {
  breathing: { te: 'ఊపిరి ఆడటం కష్టంగా ఉందా?', en: 'Is it hard to breathe?' },
  chestOrDizzy: {
    te: 'ఛాతీ నొప్పి, బరువు, కళ్ళు తిరగడం లేదా స్పృహ తప్పడం ఉందా?',
    en: 'Any chest pain, heaviness, dizziness or fainting?',
  },
  duration: { te: 'ఎప్పటి నుంచి ఉంది?', en: 'Since when?' },
  severity: { te: 'ఎంత ఇబ్బందిగా ఉంది?', en: 'How bad is it?' },
}

export const DURATION_LABELS: Record<Duration | 'unknown', Dict> = {
  today: { te: 'ఈరోజు', en: 'Today' },
  days2to3: { te: '2–3 రోజులు', en: '2–3 days' },
  over3: { te: '3 రోజులకు పైగా', en: 'Over 3 days' },
  unknown: { te: 'తెలియదు', en: 'Don’t know' },
}

export const SEVERITY_LABELS: Record<Severity | 'unknown', Dict> = {
  mild: { te: 'తక్కువ', en: 'Mild' },
  moderate: { te: 'మధ్యస్థం', en: 'Medium' },
  severe: { te: 'ఎక్కువ', en: 'Severe' },
  unknown: { te: 'తెలియదు', en: 'Don’t know' },
}

export const YESNO_LABELS = {
  yes: { te: 'అవును', en: 'Yes' },
  no: { te: 'లేదు', en: 'No' },
  unknown: { te: 'తెలియదు', en: 'Don’t know' },
} satisfies Record<string, Dict>

export const TIERS: Record<Tier, { icon: string; title: Dict; message: Dict }> = {
  emergency: {
    icon: '🚨',
    title: { te: 'అత్యవసరం', en: 'Emergency' },
    message: {
      te: 'ఇది అత్యవసరం కావచ్చు. వెంటనే 108కి కాల్ చేయండి లేదా దగ్గరలో ఉన్నవారి సహాయం తీసుకోండి.',
      en: 'This may be an emergency. Call 108 now or get help from someone nearby.',
    },
  },
  urgent: {
    icon: '⚠️',
    title: { te: 'త్వరగా డాక్టర్‌ను కలవండి', en: 'See a doctor soon' },
    message: {
      te: 'త్వరగా దగ్గరలోని ప్రాథమిక ఆరోగ్య కేంద్రంలో డాక్టర్‌ని కలవండి.',
      en: 'Please see a doctor soon at your nearest primary health centre.',
    },
  },
  nonurgent: {
    icon: '✅',
    // Not "సాధారణం" (normal): that sounds like a reassuring diagnosis
    title: { te: 'అత్యవసరం కాదు', en: 'Not an emergency' },
    message: {
      te: 'విశ్రాంతి తీసుకోండి, నీళ్లు ఎక్కువగా తాగండి. లక్షణాలు ఎక్కువైతే డాక్టర్‌ని కలవండి.',
      en: 'Rest and drink plenty of fluids. If symptoms get worse, see a doctor.',
    },
  },
}

export const WARNING_SIGNS: Dict[] = [
  { te: 'ఊపిరి ఆడకపోవడం', en: 'Trouble breathing' },
  { te: 'ఛాతీ నొప్పి లేదా బరువు', en: 'Chest pain or heaviness' },
  { te: 'స్పృహ తప్పడం లేదా ఫిట్స్', en: 'Fainting or fits' },
  { te: 'ఎక్కువ రక్తస్రావం', en: 'Heavy bleeding' },
  { te: 'గందరగోళం లేదా బాగా మగతగా ఉండటం', en: 'Confusion or being very drowsy' },
  { te: 'ముఖం వంకర, ఒక వైపు బలహీనత, మాట ముద్దగా రావడం', en: 'Face drooping, one-sided weakness or slurred speech' },
]

export const CHILD_WARNING_SIGN: Dict = {
  te: 'పిల్లలు నీళ్లు తాగకపోవడం లేదా బాగా నిద్రమత్తుగా ఉండటం',
  en: 'A child not drinking or very sleepy',
}

export const NOTICES: Record<NoticeId, Dict> = {
  notUnderstood: {
    te: 'అర్థం కాలేదు. మళ్లీ చెప్పండి లేదా కింద ఉన్న బొమ్మను నొక్కండి.',
    en: 'I didn’t understand. Please say it again or tap a picture below.',
  },
  noise: {
    te: 'శబ్దం ఎక్కువగా ఉంది, నిశ్శబ్ద ప్రదేశంలో మళ్లీ చెప్పండి.',
    en: 'It’s too noisy. Please move to a quiet place and say it again.',
  },
  silence: { te: 'చెప్పండి, నేను వింటున్నాను.', en: 'Go ahead, I’m listening.' },
  permissionDenied: {
    te: 'మైక్రోఫోన్ అనుమతి లేదు. టైప్ చేయండి లేదా బొమ్మను నొక్కండి.',
    en: 'The microphone is blocked or missing. Please type or tap a picture.',
  },
  unsupported: {
    te: 'ఈ బ్రౌజర్‌లో మాట గుర్తింపు లేదు. టైప్ చేయండి లేదా బొమ్మను నొక్కండి.',
    en: 'Voice recognition is not available in this browser. Please type or tap a picture.',
  },
  network: {
    te: 'ఇంటర్నెట్ లేదు – మాట గుర్తింపు పని చేయదు. టైప్ చేయండి లేదా బొమ్మను నొక్కండి.',
    en: 'No internet – voice recognition needs a connection. Please type or tap a picture.',
  },
  lowConfidence: {
    te: 'సరిగ్గా వినిపించలేదు – దయచేసి సరిచూసి "ముందుకు" నొక్కండి.',
    en: 'I didn’t hear clearly – please check the text and tap Continue.',
  },
  reask: { te: 'అర్థం కాలేదు, మళ్లీ చెప్పండి లేదా బటన్ నొక్కండి.', en: 'Sorry, I didn’t catch that. Say it again or tap a button.' },
  tapOptions: {
    te: 'తెరపై ఉన్న బటన్ నొక్కండి, లేదా మైక్ నొక్కి మళ్లీ చెప్పండి.',
    en: 'Tap an option on the screen, or tap the mic to try again.',
  },
  recognitionError: {
    te: 'మాట గుర్తింపులో సమస్య వచ్చింది. మైక్ నొక్కి మళ్లీ ప్రయత్నించండి లేదా టైప్ చేయండి.',
    en: 'Something went wrong with voice recognition. Tap the mic to try again, or type.',
  },
  replayHint: {
    te: 'మళ్లీ వినడానికి "మళ్లీ చెప్పు" అనండి లేదా బటన్ నొక్కండి.',
    en: 'Say “repeat” to hear it again, or tap a button.',
  },
}

/** Shown (with a Listen button) when the browser blocked speech until the user taps. */
export const AUDIO_BLOCKED: Dict = {
  te: 'ధ్వని రాలేదు. వినడానికి 🔊 బటన్ నొక్కండి.',
  en: 'The sound did not play. Tap the 🔊 button to hear it.',
}

export const DEMO_LABELS: Record<DemoId, Dict> = {
  emergency: { te: 'అత్యవసరం', en: 'Emergency' },
  blood: { te: 'వాంతుల్లో రక్తం', en: 'Blood in vomit' },
  urgent: { te: 'త్వరగా', en: 'Urgent' },
  nonurgent: { te: 'అత్యవసరం కాదు', en: 'Not an emergency' },
  negation: { te: '"లేదు" పరీక్ష', en: 'Negation check' },
  ai: { te: 'రోజువారీ మాటల్లో', en: 'Everyday phrasing' },
}

export function symptomLabel(id: SymptomId, lang: Lang): string {
  return SYMPTOM_BY_ID[id].label[lang]
}

/** Spoken read-back on the Confirm screen, e.g. "జ్వరం, తలనొప్పి, 2–3 రోజులు. సరేనా?" */
export function readBack(
  symptoms: readonly SymptomId[],
  uncertainPain: boolean,
  duration: Duration | 'unknown' | undefined,
  lang: Lang,
): string {
  const parts = symptoms.map((s) => symptomLabel(s, lang))
  if (uncertainPain) parts.push(t(lang, 'painUnclear'))
  if (duration && duration !== 'unknown') parts.push(DURATION_LABELS[duration][lang])
  return `${parts.join(', ')}. ${t(lang, 'confirmIsRight')}`
}
