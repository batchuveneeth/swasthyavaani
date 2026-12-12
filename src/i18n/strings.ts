import type { NoticeId, QuestionId } from '../domain/flow'
import { SYMPTOM_BY_ID } from '../domain/symptoms'
import type { DemoId, Duration, Lang, Patient, Reason, ReasonId, Severity, SymptomId, Tier } from '../domain/types'

/** Every user-facing string exists in Telugu (default) and English. */
export type Dict = { te: string; en: string }

const UI = {
  appName: { te: 'స్వాస్థ్యవాణి', en: 'SwasthyaVaani' },
  banner: { te: 'ప్రోటోటైప్ – వైద్య సలహా కాదు', en: 'Prototype – not medical advice' },
  simulated: { te: 'SIMULATED', en: 'SIMULATED' },
  call108: { te: '108కి కాల్ చేయండి', en: 'Call 108' },
  langSwitch: { te: 'English', en: 'తెలుగు' },
  langSwitchLabel: { te: 'Switch to English', en: 'తెలుగులోకి మార్చండి' },
  demo: { te: 'డెమో', en: 'Demo' },
  greeting: {
    te: 'తెలుగులో చెప్పండి. ఒక స్పష్టమైన అడుగు వినండి.',
    en: 'Speak in Telugu. Hear one clear next step.',
  },
  consent: {
    te: 'ఈ ఫోన్‌లో వివరాలు సేవ్ చేయాలా?',
    en: 'Save details on this phone?',
  },
  consentNote: {
    te: 'వద్దు అన్నా యాప్ పనిచేస్తుంది.',
    en: 'App works either way.',
  },
  consentYes: { te: 'అవును', en: 'Yes' },
  consentNo: { te: 'వద్దు', en: 'No' },
  whoQ: { te: 'ఈ ఇబ్బంది ఎవరికి?', en: 'Who is unwell?' },
  describeQ: { te: 'మీ ఇబ్బంది మీ మాటల్లో చెప్పండి.', en: 'Tell me the problem in your own words.' },
  describeHint: { te: 'ఉదా: "రెండు రోజులుగా జ్వరం, తలనొప్పిగా ఉంది"', en: 'e.g. "Fever for two days and a headache"' },
  micSpeak: { te: 'మాట్లాడండి', en: 'Speak' },
  micListening: { te: 'వింటున్నాను… ఆపడానికి నొక్కండి', en: 'Listening… tap to stop' },
  heard: { te: 'విన్నది:', en: 'Heard:' },
  keyboard: { te: 'టైప్ చేయండి', en: 'Type' },
  transcriptLabel: { te: 'మీరు చెప్పింది (మార్చవచ్చు)', en: 'What you said (you can edit)' },
  transcriptPlaceholder: { te: 'మీ మాటలు ఇక్కడ కనిపిస్తాయి, లేదా టైప్ చేయండి', en: 'Your words appear here, or type them' },
  continue: { te: 'ముందుకు', en: 'Continue' },
  gridTitle: { te: 'లేదా మీ ఇబ్బందిని నొక్కండి', en: 'Or tap your problem' },
  confirmQ: { te: 'నేను సరిగ్గా అర్థం చేసుకున్నానా?', en: 'Did I understand correctly?' },
  confirmIsRight: { te: 'సరేనా?', en: 'Is that right?' },
  painUnclear: { te: 'నొప్పి (ఎక్కడో చెప్పలేదు)', en: 'Pain (place not said)' },
  negatedLabel: { te: '"లేదు" అన్నవి:', en: 'You said no to:' },
  yes: { te: 'అవును', en: 'Yes' },
  no: { te: 'కాదు', en: 'No' },
  sayAgain: { te: 'మళ్లీ చెప్పండి', en: 'Say again' },
  editText: { te: 'మార్చండి', en: 'Edit' },
  remove: { te: 'తీసివేయండి', en: 'Remove' },
  clarifyQ: { te: 'నొప్పి ఎక్కడ ఉంది?', en: 'Where is the pain?' },
  clarifyOther: { te: 'వేరే చోట', en: 'Somewhere else' },
  progress: { te: 'ప్రశ్న {n}/{total}', en: 'Question {n} of {total}' },
  disclaimer: { te: 'ఇది రోగ నిర్ధారణ కాదు.', en: 'This is not a diagnosis.' },
  simulatedRules: {
    te: 'ఈ నియమాలు నమూనా (SIMULATED) మాత్రమే – వైద్యపరంగా ధృవీకరించలేదు.',
    en: 'These rules are SIMULATED – not clinically validated.',
  },
  why: { te: 'ఎందుకు ఈ సలహా?', en: 'Why this guidance?' },
  misheard: { te: 'నేను అలా చెప్పలేదు', en: 'That’s not what I said' },
  warningTitle: { te: 'ఇవి కనిపిస్తే వెంటనే 108కి కాల్ చేయండి:', en: 'Call 108 immediately if you notice:' },
  homeCareTitle: { te: 'ఇంట్లో జాగ్రత్తలు:', en: 'Care at home:' },
  phcTitle: { te: 'దగ్గరలోని ఆరోగ్య కేంద్రాలు (నమూనా – SIMULATED)', en: 'Nearby health centres (sample – SIMULATED)' },
  summary: { te: 'సారాంశం', en: 'Summary' },
  sumPatient: { te: 'ఎవరికి', en: 'Who' },
  sumSymptoms: { te: 'లక్షణాలు', en: 'Symptoms' },
  sumDuration: { te: 'ఎప్పటి నుంచి', en: 'Duration' },
  sumSeverity: { te: 'తీవ్రత', en: 'Severity' },
  sumNext: { te: 'తదుపరి అడుగు', en: 'Next step' },
  notAsked: { te: 'అడగలేదు', en: 'Not asked' },
  replay: { te: 'మళ్లీ వినండి', en: 'Listen again' },
  restart: { te: 'మళ్లీ మొదలు', en: 'Start over' },
  deleteData: { te: 'నా వివరాలు తొలగించు', en: 'Delete my data' },
  demoTitle: { te: 'డెమో దృశ్యాలు (SIMULATED)', en: 'Demo scenarios (SIMULATED)' },
  demoHint: { te: 'మైక్ లేకుండా ప్రతి మార్గాన్ని చూడండి', en: 'See every pathway without a microphone' },
  close: { te: 'మూసివేయి', en: 'Close' },
  brandSub: { te: 'SwasthyaVaani', en: 'SwasthyaVaani' },
  workspaceSymptoms: { te: 'లక్షణాల తనిఖీ', en: 'Symptom check' },
  navPrescriptions: { te: 'మందుల చీటీలు', en: 'Prescriptions' },
  startCheck: { te: 'లక్షణాల తనిఖీ ప్రారంభించండి', en: 'Start symptom check' },
  voiceBadge: { te: 'తెలుగు & English వాయిస్ సహాయం', en: 'Telugu & English voice help' },
  consentYesDesc: {
    te: 'ఫోన్‌లోనే సేవ్ చేయి',
    en: 'Save locally on device',
  },
  consentNoDesc: {
    te: 'ఏమీ సేవ్ చేయొద్దు',
    en: 'Save nothing',
  },
  privacyHeading: { te: 'వివరాలు దాచాలా?', en: 'Save details?' },
  micDockTitle: { te: 'మైక్ నొక్కి చెప్పండి', en: 'Tap mic to speak' },
  micDockHint: { te: 'తెలుగు లేదా ఇంగ్లీష్', en: 'Telugu or English' },
  progressLabel: { te: 'పురోగతి', en: 'Progress' },
  valueTitle: { te: 'ఈ యాప్ ఏం చెబుతుంది?', en: '3 clear pathways' },
  value1: { te: 'తెలుగు + ఇంగ్లీష్ మాట', en: 'Mixed Telugu + English' },
  value2: { te: '2 నిమిషాల్లో మార్గం', en: '1 clear next step' },
  value3: { te: '108 ఎప్పుడూ సిద్ధం', en: '108 always one tap' },
  demoCta: { te: 'డెమో కథలు చూడండి', en: 'Try 5 demo stories' },
  demoCtaNote: {
    te: 'మైక్ లేకున్నా 5 నిజమైన దృశ్యాలను పరీక్షించండి',
    en: 'Try 5 sample stories with no mic needed',
  },
  retry: { te: 'మళ్లీ ప్రయత్నించండి', en: 'Retry' },
  prepTitle: { te: 'వెళ్లే ముందు ఇవి సిద్ధంగా ఉంచండి', en: 'Before you go, keep these ready' },
  howTitle: { te: 'ఇది ఎలా పనిచేస్తుంది', en: 'How it works' },
  how1: { te: 'మీ ఇబ్బంది చెప్పండి', en: 'Say what is wrong' },
  how2: { te: 'చిన్న ప్రశ్నలకు జవాబివ్వండి', en: 'Answer a few questions' },
  how3: { te: 'తదుపరి అడుగు తెలుసుకోండి', en: 'Know your next step' },
  orType: { te: 'లేదా ఇక్కడ టైప్ చేయండి', en: 'Or type here' },
  showPictures: { te: 'బొమ్మలతో ఎంచుకోండి', en: 'Choose from pictures' },
  hidePictures: { te: 'బొమ్మలు దాచు', en: 'Hide pictures' },
  whatNow: { te: 'ఇప్పుడు ఏం చేయాలి?', en: 'What to do now' },
  tapMic: { te: 'మైక్ నొక్కి మాట్లాడండి', en: 'Tap the mic and speak' },
  vaaniSpeaking: { te: 'వాణి మాట్లాడుతోంది…', en: 'Vaani is speaking…' },
  listenNow: { te: 'వినండి', en: 'Listen' },
  teleManas: {
    te: 'మానసిక ఆరోగ్య సహాయం: Tele-MANAS 14416 (ఉచితం, 24 గంటలు)',
    en: 'Mental health support: Tele-MANAS 14416 (free, 24×7)',
  },
  aiOn_gemini: { te: 'AI · Gemini', en: 'AI · Gemini' },
  aiOn_claude: { te: 'AI · Claude', en: 'AI · Claude' },
  aiOn_unknown: { te: 'AI', en: 'AI' },
  aiOff: { te: 'నియమాలు మాత్రమే', en: 'Rules only' },
  aiOnTitle: {
    te: 'AI మీ మాటలను అర్థం చేసుకోవడానికి సహాయం చేస్తుంది. ఏ మార్గం అనేది స్థిర భద్రతా నియమాలే నిర్ణయిస్తాయి.',
    en: 'AI helps understand your words. The care pathway is always decided by fixed safety rules.',
  },
  aiOffTitle: { te: 'AI ఆఫ్‌లో ఉంది – యాప్ తన నియమాలతో పనిచేస్తోంది.', en: 'AI is off – the app is using its built-in rules.' },
  aiThinking: { te: 'వాణి అర్థం చేసుకుంటోంది…', en: 'Vaani is understanding…' },
  // Gemini free tier: Google may use and human-review inputs (aistudio.google.com/docs/terms, checked 2026-12-10).
  aiNote_gemini: {
    te: 'AI ఆన్‌లో ఉంది: మీ మాటలు అర్థం చేసుకోవడానికి Google Gemini AIకి పంపుతాం. మీ పేరు, ఫోన్ నంబర్ లాంటి వ్యక్తిగత వివరాలు చెప్పకండి. ఈ యాప్ వాటిని సేవ్ చేయదు.',
    en: 'AI is on: your words are sent to Google’s Gemini AI to understand them. Don’t say your name, phone number or other personal details. This app does not save them.',
  },
  aiNote_claude: {
    te: 'AI ఆన్‌లో ఉంది: మీ మాటలు అర్థం చేసుకోవడానికి Claude (Anthropic AI)కి పంపుతాం. ఈ యాప్ వాటిని సేవ్ చేయదు.',
    en: 'AI is on: your words are sent to Claude (Anthropic’s AI) to understand them. This app does not save them.',
  },
  aiNote_unknown: {
    te: 'AI ఆన్‌లో ఉంది: మీ మాటలు అర్థం చేసుకోవడానికి AI సేవకు పంపుతాం. వ్యక్తిగత వివరాలు చెప్పకండి. ఈ యాప్ వాటిని సేవ్ చేయదు.',
    en: 'AI is on: your words are sent to an AI service to understand them. Don’t say personal details. This app does not save them.',
  },
  aiChip: { te: 'AI', en: 'AI' },
  aiChipTitle: { te: 'AI అర్థం చేసుకుంది – తప్పయితే తీసివేయండి', en: 'Understood by AI – remove it if it’s wrong' },
  explainTitle: { te: 'వాణి వివరణ', en: 'Vaani explains' },
  explainLoading: { te: 'వివరణ సిద్ధం చేస్తున్నాను…', en: 'Preparing an explanation…' },
  explainUnavailable: {
    te: 'ప్రస్తుతం AI వివరణ అందుబాటులో లేదు. కింద "ఎందుకు ఈ సలహా?" చూడండి.',
    en: 'The AI explanation isn’t available right now. See “Why this guidance?” below.',
  },
  explainNote: {
    te: 'ఈ వివరణను AI రాసింది. ఏ మార్గం అనేది స్థిర భద్రతా నియమాలే నిర్ణయించాయి.',
    en: 'Written by AI. The pathway itself was decided by fixed safety rules.',
  },
  explainListen: { te: 'వివరణ వినండి', en: 'Hear explanation' },
  voiceMissing: { te: 'ఈ పరికరంలో తెలుగు వాయిస్ లేదు – దయచేసి చదవండి.', en: 'No English voice on this device – please read the text.' },
  voiceMissingDesc: {
    te: 'దయచేసి స్క్రీన్‌పై ఉన్న తెలుగు సూచనలను నెమ్మదిగా చదవండి. ఇంగ్లీష్ వాయిస్ వినిపించబడదు.',
    en: 'Speech playback is unavailable here. Please read the text on screen — another language voice will not be substituted.',
  },
  safetySub: { te: 'Prototype – not medical advice', en: 'నమూనా మాత్రమే — వైద్య సలహా కాదు' },
  call108Compact: { te: '108 కాల్', en: 'Call 108' },
  welcomeHeroTitle: { te: 'నేను మీ వాణి.', en: 'Hi, I am Vaani.' },
  welcomeHeroSub: {
    te: '108 కాల్ చేయాలా, డాక్టర్‌ని కలవాలా, లేదా ఇంట్లో విశ్రాంతినా — మీ మాటల్లో చెప్పండి, నేను 2 నిమిషాల్లో చెబుతాను.',
    en: 'Call 108, see a doctor, or rest at home? Say how you feel — get one clear step in 2 minutes.',
  },
  value1Desc: { te: 'వైద్య పదాలు అక్కర్లేదు.', en: 'No medical jargon.' },
  value2Desc: { te: 'ఒక్కో చిన్న ప్రశ్న మాత్రమే.', en: 'Short spoken questions.' },
  value3Desc: { te: 'స్పష్టమైన తదుపరి అడుగు.', en: 'Clear safe pathway.' },
  how1Desc: { te: 'మాట్లాడండి లేదా బొమ్మ నొక్కండి.', en: 'Speak or tap symptoms.' },
  how2Desc: { te: '2–3 చిన్న ప్రశ్నలు.', en: '2–3 easy questions.' },
  how3Desc: { te: 'తదుపరి అడుగు వినండి.', en: 'Hear your next step.' },
  micBarExample: {
    te: 'ఉదా: "నాకు fever గా ఉంది"',
    en: 'e.g. "I have fever since yesterday"',
  },
  typeInstead: { te: 'టైప్ చేయండి', en: 'Type' },
  inputModeLabel: { te: 'విధానం', en: 'Mode' },
  modeVoice: { te: 'వాయిస్', en: 'Voice' },
  modeText: { te: 'టెక్స్ట్', en: 'Text' },
  modeTap: { te: 'తాకండి', en: 'Tap' },
  modeRead: { te: 'వినండి', en: 'Read aloud' },
  send: { te: 'పంపండి', en: 'Send' },
  whoSub: {
    te: 'ఒకరిని ఎంచుకోండి:',
    en: 'Tap one:',
  },
  whoTextPlaceholder: {
    te: 'లేదా టైప్ చేయండి (ఉదా: మా అమ్మ)...',
    en: 'Or type (e.g. My mother)...',
  },
  whoMeDesc: { te: 'నా కోసం', en: 'For myself' },
  whoChildDesc: { te: '12 ఏళ్ల లోపు', en: 'Under 12 yrs' },
  whoElderDesc: { te: '60+ పెద్దవారు', en: 'Age 60+' },
  whoPregDesc: { te: 'గర్భవతి సంరక్షణ', en: 'Maternal care' },
  describeSub: {
    te: 'మీ మాటల్లో చెప్పండి లేదా కింద బొమ్మలు నొక్కండి.',
    en: 'Speak naturally or tap icons below.',
  },
  liveWordsBadge: { te: 'వింటున్నది', en: 'Live words' },
  transcriptNote: {
    te: 'తప్పు ఉంటే మార్చండి.',
    en: 'Edit text if needed.',
  },
  micHintStop: { te: 'పూర్తయ్యాక మైక్ నొక్కండి', en: 'Tap mic again when done' },
  confirmSub: {
    te: 'ఇవి సరిగ్గా ఉన్నాయా?',
    en: 'Does this sound right?',
  },
  detectedLabel: { te: 'లక్షణాలు:', en: 'Detected:' },
  yesDesc: { te: 'ముందుకు వెళ్ళండి', en: 'Next questions' },
  noDesc: { te: 'మళ్లీ మార్చండి', en: 'Edit or retry' },
  elderBadge: { te: 'నెమ్మదిగా ఎంచుకోండి', en: 'Easy tap mode' },
  clarifySub: {
    te: 'నొప్పి ఉన్న చోటు తాకండి:',
    en: 'Tap where it hurts:',
  },
  chestReassure: {
    te: 'ఛాతీ నొప్పి ఎక్కువగా ఉంటే వెంటనే 108 కాల్ చేయండి.',
    en: 'Severe chest pain? Call 108 immediately.',
  },
  followupSub: { te: 'సరైన జవాబు నొక్కండి:', en: 'Tap your answer:' },
  previewHeading: { te: 'ఈ తనిఖీలోని ప్రశ్నల వరుస', en: 'Questions in this check' },
  prevQuestion: { te: 'వెనుకకు', en: 'Previous' },
  badgeEmergency: { te: 'అత్యవసరం · EMERGENCY', en: 'EMERGENCY' },
  badgeUrgent: { te: 'త్వరగా డాక్టర్‌ను కలవండి · URGENT', en: 'URGENT · SEE A DOCTOR SOON' },
  badgeNonUrgent: { te: 'అత్యవసరం కాదు · NON-URGENT', en: 'NOT AN EMERGENCY · HOME CARE' },
  misheardPrompt: {
    te: 'వాణి పొరపాటుగా అర్థం చేసుకుందా? మీరు ఈ లక్షణాలు చెప్పలేదా?',
    en: 'Did Vaani misunderstand? Did you not say these symptoms?',
  },
  phcSearchPlaceholder: { te: 'మండలం లేదా గ్రామం పేరు (నమూనా)...', en: 'Search mandal or village (simulated)...' },
  directions: { te: 'దారి చూడండి', en: 'Directions' },
  directionsSimulated: {
    te: 'నమూనా మ్యాప్ దిశ (SIMULATED) — నిజమైన GPS స్థానం కాదు.',
    en: 'Simulated facility info only — not a verified or live GPS location.',
  },
  confirmRestartTitle: { te: 'కొత్త లక్షణాల తనిఖీ ప్రారంభించాలా?', en: 'Start a new symptom check?' },
  confirmRestartDesc: {
    te: 'ప్రస్తుత సమాధానాలు తొలగించబడతాయి. దీనిని వెనక్కి తీసుకోలేరు.',
    en: 'Your current answers will be cleared. This cannot be undone.',
  },
  keepCurrent: { te: 'ప్రస్తుతమే ఉంచు', en: 'Keep current' },
  startFresh: { te: 'కొత్తగా ప్రారంభించు', en: 'Start fresh' },
  readAloud: { te: 'చదివి వినిపించు', en: 'Read aloud' },
  rxShellTitle: { te: 'ప్రిస్క్రిప్షన్ & మందుల సహాయి (PWA)', en: 'Prescription & Medicine Helper (PWA)' },
  rxShellBody: {
    te: 'ఈ విభాగం మీ స్వంత ప్రిస్క్రిప్షన్‌ను చదివి, సరిచూసుకుని, మందుల సమయాన్ని గుర్తు చేయడానికి రూపొందించబడింది. ఇది ఎప్పుడూ మోతాదును మార్చదు లేదా మందులు సూచించదు.',
    en: 'This section reads back your own prescription, asks you to verify flagged fields, and reminds you of medicine times. It never changes or recommends doses.',
  },
  rxNotMedical: {
    te: 'వైద్య సలహా కాదు · సందేహం ఉంటే దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.',
    en: 'Not medical advice · Please ask your doctor or pharmacist if unsure.',
  },
  rxBackendCheck: { te: 'లోకల్ సర్వర్ స్థితి తనిఖీ చేయండి', en: 'Check local backend status' },
  rxBackendOnline: { te: 'లోకల్ సర్వర్ సిద్ధంగా ఉంది', en: 'Local backend connected' },
  rxBackendOffline: {
    te: 'ఆఫ్‌లైన్ మోడ్ — లోకల్ ట్రయేజ్ మరియు ప్రిస్క్రిప్షన్ డెమో అందుబాటులో ఉన్నాయి',
    en: 'Offline mode — local triage & demo tools available',
  },
  rxConsentTitle: { te: 'ఫోటో గోప్యత & అనుమతి', en: 'Photo Privacy & Consent' },
  rxConsentBody: {
    te: 'మీ ప్రిస్క్రిప్షన్ ఫోటో ఎన్‌క్రిప్ట్ చేయబడి లోకల్‌గా సేవ్ అవుతుంది. మీరు అనుమతిస్తేనే ఉచిత Gemini రీడర్‌కు వెళ్తుంది; లేదంటే పూర్తిగా మీ ఫోన్‌/లోకల్ సర్వర్‌లోనే చదవబడుతుంది.',
    en: 'Your prescription image is encrypted and stored locally. It goes to the Gemini cloud reader only if you allow it; otherwise processing stays local-only.',
  },
  rxConsentLocal: { te: 'లోకల్ మాత్రమే (క్లౌడ్ వద్దు)', en: 'Local only (no cloud)' },
  rxConsentCloud: { te: 'క్లౌడ్ రీడర్‌ను అనుమతించు (Gemini)', en: 'Allow cloud reader (Gemini)' },
  rxHandwritingWarn: {
    te: 'ముఖ్య గమనిక: చేతిరాత గుర్తింపు తప్పు కావచ్చు. ప్రతి మందును తప్పకుండా సరిచూడండి.',
    en: 'Honest limit: handwriting recognition can be wrong — please always verify every field.',
  },
  rxUploadBtn: { te: 'ఫోటో / PDF ఎంచుకోండి', en: 'Upload Photo / PDF' },
  rxCameraBtn: { te: 'కెమెరా తెరవండి', en: 'Open Camera' },
  rxTakePhoto: { te: 'ఫోటో తీయండి', en: 'Capture Photo' },
  rxCloseCamera: { te: 'కెమెరా మూసివేయి', en: 'Close Camera' },
  rxDemoSample: { te: 'నమూనా ప్రిస్క్రిప్షన్ (ఆఫ్‌లైన్ డెమో)', en: 'Load Sample Prescription (Demo)' },
  rxCheckQuality: { te: 'నాణ్యత చూడండి', en: 'Check Image Quality' },
  rxExtractBtn: { te: 'ప్రిస్క్రిప్షన్ చదవండి', en: 'Read Prescription' },
  rxAddPage: { te: 'మరో పేజీ కలపండి', en: 'Add Page' },
  rxRetake: { te: 'మళ్లీ తీయండి', en: 'Retake' },
  rxQualityScore: { te: 'ఫోటో నాణ్యత:', en: 'Image quality:' },
  rxRetakeDark: { te: 'చాలా చీకటిగా ఉంది — వెలుతురులో తీయండి', en: 'Too dark — move to brighter light' },
  rxRetakeBlurry: { te: 'అస్పష్టంగా (బ్లర్) ఉంది — కెమెరా కదలకుండా పట్టుకోండి', en: 'Blurry — hold camera steady' },
  rxRetakeGlare: { te: 'కాంతి మెరుపు ఉంది — ఫ్లాష్ లేకుండా తీయండి', en: 'Glare detected — avoid harsh reflections' },
  rxRetakeCropped: {
    te: 'అంచులు కట్ అయినట్లు ఉన్నాయి — పూర్తి పేజీ కనిపించేలా తీయండి',
    en: 'Edges look cropped — fit the whole page in frame',
  },
  rxReviewTitle: { te: 'పక్కపక్కనే సరిచూసుకోండి', en: 'Side-by-Side Verification' },
  rxFlaggedPending: { te: 'సరిచూడాల్సిన ఫీల్డ్‌లు మిగిలి ఉన్నాయి:', en: 'Flagged fields remaining:' },
  rxConfirmField: { te: 'సరే (నిర్ధారించు)', en: 'Confirm' },
  rxMarkUnreadable: { te: 'చదవలేము అని గుర్తించు', en: 'Mark unreadable' },
  rxConfirmAll: { te: 'అన్నీ నిర్ధారించండి', en: 'Confirm all' },
  rxSuggestions: { te: 'సూచనలు (మీరే ఎంచుకోండి):', en: 'Suggestions (tap to use):' },
  rxPlausibilityWarn: {
    te: 'విలువ అసాధారణంగా ఉంది — దయచేసి మీ డాక్టర్‌తో నిర్ధారించుకోండి.',
    en: 'Unusual value — please confirm with your doctor.',
  },
  rxDuplicateWarn: {
    te: 'ఇదే మందు మరో యాక్టివ్ ప్రిస్క్రిప్షన్‌లో కూడా ఉంది — దయచేసి మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌తో సరిచూడండి.',
    en: 'The same medicine appears in two prescriptions — please check with your doctor or pharmacist.',
  },
  rxConfirmedTitle: { te: 'నిర్ధారించిన ప్రిస్క్రిప్షన్', en: 'Confirmed Prescription' },
  rxReaderUsed: { te: 'వాడిన రీడర్:', en: 'Reader used:' },
  rxReadAll: { te: 'మొత్తం చదివి వినిపించు', en: 'Read everything aloud' },
  rxPause: { te: 'ఆపు', en: 'Pause' },
  rxResume: { te: 'కొనసాగించు', en: 'Resume' },
  rxRepeat: { te: 'మళ్లీ విను', en: 'Repeat' },
  rxSlower: { te: 'నెమ్మదిగా', en: 'Slower' },
  rxSpeedLabel: { te: 'వేగం:', en: 'Speed:' },
  rxNewScan: { te: 'మరో ప్రిస్క్రిప్షన్ స్కాన్ చేయండి', en: 'Scan another prescription' },
  rxVoiceConfirmPlaceholder: {
    te: 'వాయిస్/టెక్స్ట్: "సరే" లేదా "confirm" అని చెప్పండి',
    en: 'Voice/Text: say or type "confirm" or "unreadable"',
  },
  qaTitle: { te: 'ప్రిస్క్రిప్షన్ గురించి అడగండి', en: 'Ask About Your Prescription' },
  qaHint: {
    te: 'నిర్ధారించిన మందుల గురించి మాత్రమే (ఎప్పుడు, తిన్న తర్వాతనా, ఎన్ని రోజులు) సమాధానం ఇస్తుంది.',
    en: 'Answers strictly from your confirmed prescription (when to take, food timing, how many days).',
  },
  qaPlaceholder: {
    te: 'ప్రశ్న అడగండి (ఉదా: ఈ మాత్ర ఎప్పుడు వేసుకోవాలి?)',
    en: 'Ask a question (e.g. When should I take Paracetamol?)',
  },
  tabScan: { te: 'స్కాన్ & సరిచూడండి', en: 'Scan & Review' },
  tabReminders: { te: 'రిమైండర్లు', en: 'Reminders' },
  tabLibrary: { te: 'లైబ్రరీ', en: 'Library' },
  tabSettings: { te: 'సెట్టింగ్స్', en: 'Settings' },
  remTitle: { te: 'మందుల రిమైండర్లు & కోర్సు', en: 'Medicine Reminders & Course' },
  remNeedConfirm: {
    te: 'రిమైండర్లు చూడటానికి ముందు ప్రిస్క్రిప్షన్‌ను నిర్ధారించండి (లేదా డెమో నొక్కండి).',
    en: 'Please confirm a prescription (or load the demo) to view reminders.',
  },
  remPushExplain: {
    te: 'మీరు "రిమైండర్లు ఆన్ చేయండి" నొక్కితే మాత్రమే సమయానికి బ్రౌజర్ నోటిఫికేషన్లు వస్తాయి.',
    en: 'Notifications are sent only after you tap Enable reminders.',
  },
  remPushHonesty: {
    te: 'గమనిక: నోటిఫికేషన్ స్వయంగా మాట్లాడదు; నొక్కి తెరిచిన తర్వాత వాణి తెలుగులో చదువుతుంది. బ్రౌజర్ మూసివేస్తే డెలివరీ OS పై ఆధారపడి ఉంటుంది.',
    en: 'Note: Notifications cannot speak on their own; tap to open for Telugu read-aloud. Speech needs a prior tap; iOS requires installing the PWA.',
  },
  remEnableBtn: { te: 'రిమైండర్లు ఆన్ చేయండి', en: 'Enable reminders' },
  remFireDemo: { te: 'ఇప్పుడు రిమైండర్ చూపించు', en: 'Trigger live reminder' },
  remPushEnabled: { te: 'వెబ్ పుష్ రిమైండర్లు ఆన్ చేయబడ్డాయి', en: 'Web Push reminders enabled' },
  remInTabFallback: {
    te: 'పుష్ నోటిఫికేషన్లు అందుబాటులో లేవు లేదా అనుమతి లేదు — యాప్ తెరిచి ఉన్నప్పుడు ఇన్-ట్యాబ్ రిమైండర్ పనిచేస్తుంది.',
    en: 'Push notifications unavailable or denied — in-tab reminder fallback is active.',
  },
  remTaken: { te: 'వేసుకున్నాను', en: 'Taken' },
  remSnooze: { te: '15 ని. తర్వాత గుర్తు చేయి', en: 'Remind in 15 min' },
  remSkip: { te: 'వదిలివేయండి', en: 'Skip' },
  remMissed: { te: 'మిస్ అయినవి', en: 'Missed' },
  remPending: { te: 'మిగిలినవి', en: 'Pending' },
  remAnswerPlaceholder: { te: 'వాయిస్/టెక్స్ట్: వేసుకున్నాను / తర్వాత / వద్దు', en: 'Voice/Text: yes / later / skip' },
  remAdherenceTitle: { te: 'మందుల అనుసరణ (వారపు వివరాలు)', en: 'Adherence Summary' },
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
  remSosTitle: { te: 'అవసరమైతే వేసుకునేవి (SOS లాగ్)', en: 'As-Needed (SOS) Log' },
  remSosLog: { te: 'వేసుకున్నట్లు నమోదు చేయండి', en: 'Log SOS dose' },
  remScheduleList: { te: 'రాబోయే సమయాలు (గ్రూప్ చేసినవి)', en: 'Scheduled Reminder Groups' },
  libTitle: { te: 'ప్రిస్క్రిప్షన్ లైబ్రరీ', en: 'Prescription Library' },
  libSearchPlaceholder: { te: 'డాక్టర్, మందు లేదా తేదీ ద్వారా వెతకండి', en: 'Search by doctor, medicine, or date' },
  libEmpty: { te: 'ఇంకా నిర్ధారించిన ప్రిస్క్రిప్షన్లు లేవు.', en: 'No confirmed prescriptions yet.' },
  libActive: { te: 'యాక్టివ్', en: 'Active' },
  libArchived: { te: 'ఆర్కైవ్', en: 'Archived' },
  libOpen: { te: 'తెరవండి', en: 'Open' },
  libViewImage: { te: 'ఫోటో చూడండి', en: 'View image' },
  libArchive: { te: 'ఆర్కైవ్ చేయండి', en: 'Archive' },
  libUnarchive: { te: 'యాక్టివ్ చేయండి', en: 'Restore' },
  libDelete: { te: 'తొలగించు', en: 'Delete' },
  setTitle: { te: 'సెట్టింగ్స్ & గోప్యత', en: 'Settings & Privacy' },
  setLang: { te: 'భాష', en: 'Language' },
  setTextSize: { te: 'అక్షరాల పరిమాణం', en: 'Text size' },
  setHighContrast: { te: 'హై కాంట్రాస్ట్', en: 'High contrast' },
  setReducedMotion: { te: 'తక్కువ యానిమేషన్', en: 'Reduced motion' },
  setReaderMode: { te: 'రీడర్ విధానం', en: 'Reader mode' },
  setMealTimes: { te: 'భోజన సమయాలు', en: 'Meal times' },
  setPrivacyTitle: { te: 'డేటా & గోప్యత', en: 'Data & Privacy' },
  setExportData: { te: 'నా డేటా డౌన్‌లోడ్ చేయండి', en: 'Export my data' },
  setDeleteEverything: { te: 'అన్నీ తొలగించండి', en: 'Delete everything' },
  setWipeConfirmPrompt: {
    te: 'మీ ప్రిస్క్రిప్షన్లు, ఫోటోలు, రిమైండర్లు అన్నీ తొలగించాలా? "అవును" అని నిర్ధారించండి.',
    en: 'Delete all prescriptions, encrypted images, and reminders? Confirm yes.',
  },
  setAdminMetrics: { te: 'రీడర్ మెట్రిక్స్ & బెంచ్‌మార్క్', en: 'Reader Metrics & Benchmark' },
  setLoadMetrics: { te: 'మెట్రిక్స్ చూడండి', en: 'Load metrics' },
  demoRxBtn: { te: 'ప్రిస్క్రిప్షన్ పూర్తి కథ డెమో (ఆఫ్‌లైన్)', en: 'Prescription Full Story Demo (Offline)' },
  demoRxSub: {
    te: 'కెమెరా, మైక్, ఇంటర్నెట్ లేకుండా: సమీక్ష → తెలుగు చదువు → 3 ప్రశ్నలు → రిమైండర్ → కోర్సు పూర్తి',
    en: 'No camera, mic, or internet: Review → Read aloud → 3 Q&A → Reminder → Course complete',
  },
  demoGuideTitle: {
    te: 'స్క్రిప్టెడ్ ఆఫ్‌లైన్ డెమో మోడ్ (ఇంటర్నెట్ లేదు)',
    en: 'Scripted Offline Demo Mode (Zero Network)',
  },
} satisfies Record<string, Dict>

export type UiKey = keyof typeof UI

export function t(lang: Lang, key: UiKey, params: Record<string, string | number> = {}): string {
  return UI[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`))
}

/** Journey steps shown in the header progress tracker. */
export const STEP_LABELS: Dict[] = [
  { te: 'ఎవరికి', en: 'Who' },
  { te: 'చెప్పండి', en: 'Describe' },
  { te: 'సరిచూడండి', en: 'Check' },
  { te: 'ప్రశ్నలు', en: 'Questions' },
  { te: 'సలహా', en: 'Guidance' },
]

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

export const TIERS: Record<Tier, { icon: string; title: Dict; message: Dict; next: Dict }> = {
  emergency: {
    icon: '🚨',
    title: { te: 'అత్యవసరం', en: 'Emergency' },
    message: {
      te: 'ఇది అత్యవసరం కావచ్చు. వెంటనే 108కి కాల్ చేయండి లేదా దగ్గరలో ఉన్నవారి సహాయం తీసుకోండి.',
      en: 'This may be an emergency. Call 108 now or get help from someone nearby.',
    },
    next: { te: 'వెంటనే 108కి కాల్ చేయండి', en: 'Call 108 now' },
  },
  urgent: {
    icon: '⚠️',
    title: { te: 'త్వరగా డాక్టర్‌ను కలవండి', en: 'See a doctor soon' },
    message: {
      te: 'త్వరగా దగ్గరలోని ప్రాథమిక ఆరోగ్య కేంద్రంలో డాక్టర్‌ని కలవండి.',
      en: 'Please see a doctor soon at your nearest primary health centre.',
    },
    next: { te: 'ఈరోజే లేదా రేపు PHCలో డాక్టర్‌ని కలవండి', en: 'See a PHC doctor today or tomorrow' },
  },
  nonurgent: {
    icon: '✅',
    // Not "సాధారణం" (normal): that sounds like a reassuring diagnosis
    title: { te: 'అత్యవసరం కాదు', en: 'Not an emergency' },
    message: {
      te: 'విశ్రాంతి తీసుకోండి, నీళ్లు ఎక్కువగా తాగండి. లక్షణాలు ఎక్కువైతే డాక్టర్‌ని కలవండి.',
      en: 'Rest and drink plenty of fluids. If symptoms get worse, see a doctor.',
    },
    next: { te: 'ఇంట్లో విశ్రాంతి, లక్షణాలు గమనించండి', en: 'Rest at home and watch your symptoms' },
  },
}

export const HOME_CARE: Dict[] = [
  { te: 'విశ్రాంతి తీసుకోండి', en: 'Rest' },
  { te: 'నీళ్లు, ద్రవాలు ఎక్కువగా తాగండి', en: 'Drink plenty of water and fluids' },
  { te: '3 రోజుల్లో తగ్గకపోతే డాక్టర్‌ని కలవండి', en: 'See a doctor if not better in 3 days' },
]

export const PREP_ITEMS: Dict[] = [
  { te: 'ఫోన్ ఛార్జ్ అయి ఉండేలా చూడండి', en: 'Keep your phone charged' },
  { te: 'లక్షణాలు ఎప్పటి నుంచి ఉన్నాయో గుర్తు చేసుకోండి', en: 'Note when the symptoms started' },
  { te: 'కుటుంబంలో ఒకరు మీతో రావడం మంచిది', en: 'Ask a family member to come with you' },
]

export const WARNING_SIGNS: Dict[] = [
  { te: 'ఊపిరి ఆడకపోవడం', en: 'Trouble breathing' },
  { te: 'ఛాతీ నొప్పి లేదా బరువు', en: 'Chest pain or heaviness' },
  { te: 'స్పృహ తప్పడం లేదా ఫిట్స్', en: 'Fainting or fits' },
  { te: 'ఎక్కువ రక్తస్రావం', en: 'Heavy bleeding' },
  { te: 'గందరగోళం లేదా బాగా మగతగా ఉండటం', en: 'Confusion or being very drowsy' },
  { te: 'ముఖం వంకర, ఒక వైపు బలహీనత, మాట ముద్దగా రావడం', en: 'Face drooping, one-sided weakness or slurred speech' },
  { te: 'పిల్లలు నీళ్లు తాగకపోవడం లేదా బాగా నిద్రమత్తుగా ఉండటం', en: 'A child not drinking or very sleepy' },
]

/** Clearly fictional sample centres (SIMULATED). Never present these as real facilities. */
export const SAMPLE_PHCS: Dict[] = [
  { te: 'నమూనా PHC – ఎ (కల్పితం) · 2 కి.మీ.', en: 'Sample PHC – A (fictional) · 2 km' },
  { te: 'నమూనా PHC – బి (కల్పితం) · 5 కి.మీ.', en: 'Sample PHC – B (fictional) · 5 km' },
]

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
  storageFailed: { te: 'వివరాలు సేవ్ కాలేదు. యాప్ మామూలుగానే పనిచేస్తుంది.', en: 'Could not save your details. The app still works.' },
  deleted: { te: 'మీ వివరాలు తొలగించాం.', en: 'Your data has been deleted.' },
  deleteFailed: {
    te: 'వివరాలు తొలగించలేకపోయాం. బ్రౌజర్ సెట్టింగ్స్‌లో ఈ సైట్ డేటాను తొలగించండి.',
    en: 'Could not delete your data. Please clear this site’s data in your browser settings.',
  },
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
  aiFallback: {
    te: 'AI అందుబాటులో లేదు – యాప్‌లోని నియమాలతో అర్థం చేసుకున్నాను. దయచేసి సరిచూడండి.',
    en: 'AI is unavailable – I used the app’s built-in rules. Please check this is right.',
  },
}

/** Shown (with a Listen button) when the browser blocked speech until the user taps. */
export const AUDIO_BLOCKED: Dict = {
  te: 'బ్రౌజర్ ఆడియోను ఆపింది – వినడానికి నొక్కండి.',
  en: 'The browser blocked audio – tap to hear it.',
}

export const DEMO_LABELS: Record<DemoId, Dict> = {
  emergency: { te: 'అత్యవసరం', en: 'Emergency' },
  blood: { te: 'వాంతుల్లో రక్తం', en: 'Blood in vomit' },
  urgent: { te: 'త్వరగా', en: 'Urgent' },
  nonurgent: { te: 'అత్యవసరం కాదు', en: 'Not an emergency' },
  negation: { te: '"లేదు" పరీక్ష', en: 'Negation check' },
  ai: { te: 'AI అర్థం చేసుకోవడం (మాండలికం)', en: 'AI understanding (everyday phrasing)' },
}

const REASONS: Record<ReasonId, Dict> = {
  'emergency.symptom': { te: '"{symptom}" అని చెప్పారు – ఇది అత్యవసర లక్షణం', en: 'You mentioned "{symptom}" – an emergency sign' },
  'emergency.breathing_yes': { te: 'ఊపిరి ఇబ్బంది ఉందని చెప్పారు', en: 'You said breathing is difficult' },
  'emergency.breathing_unknown': {
    te: 'ఊపిరి గురించి "తెలియదు" అన్నారు – జాగ్రత్త కోసం అత్యవసరంగా పరిగణించాం',
    en: 'You weren’t sure about breathing – treated as an emergency to be safe',
  },
  'emergency.chest_yes': { te: 'ఛాతీ నొప్పి / కళ్ళు తిరగడం ఉందని చెప్పారు', en: 'You said there is chest pain, dizziness or fainting' },
  'emergency.chest_unknown': {
    te: 'ఛాతీ నొప్పి గురించి "తెలియదు" అన్నారు – జాగ్రత్త కోసం అత్యవసరంగా పరిగణించాం',
    en: 'You weren’t sure about chest pain – treated as an emergency to be safe',
  },
  'emergency.fever_neck_stiffness': {
    te: 'జ్వరంతో పాటు మెడ బిగుసుకుపోవడం – వెంటనే వైద్య సహాయం తీసుకోవాలని సూచించే గుర్తు',
    en: 'Fever with a stiff neck – a sign to seek emergency help',
  },
  'urgent.severity_severe': { te: 'ఇబ్బంది ఎక్కువగా ఉందన్నారు', en: 'You said it is severe' },
  'urgent.severity_unknown': { te: 'ఇబ్బంది ఎంత ఉందో తెలియదన్నారు – జాగ్రత్త కోసం', en: 'You weren’t sure how bad it is – to be safe' },
  'urgent.duration_over3': { te: '3 రోజులకు పైగా ఉంది', en: 'It has lasted more than 3 days' },
  'urgent.duration_unknown': { te: 'ఎప్పటి నుంచో తెలియదన్నారు – జాగ్రత్త కోసం', en: 'You weren’t sure how long – to be safe' },
  'urgent.gi_weakness': { te: 'వాంతులు లేదా విరేచనాలతో పాటు నీరసం', en: 'Vomiting or diarrhoea with weakness' },
  'urgent.fever_vulnerable': { te: 'పిల్లలకు లేదా గర్భిణీకి జ్వరం', en: 'Fever in a child or pregnant woman' },
  'urgent.pregnancy_warning': { te: 'గర్భిణీకి తలనొప్పి, కడుపు నొప్పి లేదా వాంతులు', en: 'Headache, stomach pain or vomiting in pregnancy' },
  'urgent.child_dehydration': {
    te: 'పిల్లలకు వాంతులు లేదా విరేచనాలు – ఒంట్లో నీరు తగ్గే ప్రమాదం',
    en: 'Vomiting or diarrhoea in a child – risk of dehydration',
  },
  'urgent.injury_warning': { te: 'దెబ్బతో పాటు వాంతులు లేదా తలనొప్పి', en: 'Injury with vomiting or headache' },
  'urgent.elderly_fever': { te: 'పెద్దవారికి జ్వరం', en: 'Fever in an elderly person' },
  'urgent.bp_warning': { te: 'బీపీ ఎక్కువగా ఉండి తలనొప్పి లేదా గర్భం', en: 'High BP with headache, or during pregnancy' },
  'urgent.fever_rash': { te: 'జ్వరంతో పాటు దద్దుర్లు', en: 'Fever with a rash' },
  'urgent.dehydration_risk': {
    te: 'ఒంట్లో నీరు తగ్గే పరిస్థితి – పిల్లలు, పెద్దవారు లేదా వాంతులు / విరేచనాలతో',
    en: 'Dehydration risk – in a child, elderly person, or with vomiting/diarrhoea',
  },
  'urgent.elderly_injury': { te: 'పెద్దవారికి దెబ్బ – పరిశీలన అవసరం', en: 'Injury in an elderly person – needs review' },
  'nonurgent.default': {
    te: 'మీ సమాధానాల్లో అత్యవసర లేదా త్వరిత లక్షణాలు కనిపించలేదు',
    en: 'No emergency or urgent signs were found in your answers',
  },
}

export function symptomLabel(id: SymptomId, lang: Lang): string {
  return SYMPTOM_BY_ID[id].label[lang]
}

export function reasonText(reason: Reason, lang: Lang): string {
  const symptom = reason.symptom ? symptomLabel(reason.symptom, lang) : ''
  return REASONS[reason.id][lang].replace('{symptom}', symptom)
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
