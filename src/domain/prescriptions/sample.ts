import type { ExtractedPrescription, PrescriptionPage, ReminderDose, SosDose } from './types'

/** SIMULATED sample prescription pages — not from a real patient. */
export const SAMPLE_PAGES: readonly PrescriptionPage[] = [
  {
    id: 'p1',
    label: { te: 'పేజీ 1', en: 'Page 1' },
    qualityScore: 92,
    qualityNote: { te: 'స్పష్టంగా ఉంది — చదవడానికి సిద్ధం', en: 'Clear — ready to read' },
  },
  {
    id: 'p2',
    label: { te: 'పేజీ 2 (తనిఖీ అవసరం)', en: 'Page 2 (Needs attention)' },
    qualityScore: 48,
    qualityNote: { te: 'మళ్ళీ తీయడం మంచిది', en: 'Retake recommended' },
    warnings: [
      { te: 'చీకటిగా ఉంది (Too dark)', en: 'Too dark' },
      { te: 'మసకగా ఉంది (Blurry)', en: 'Blurry' },
      { te: 'మెరుపు ఉంది (Glare)', en: 'Glare' },
      { te: 'కట్ అయింది (Cropped)', en: 'Cropped' },
    ],
  },
]

export const SAMPLE_PRESCRIPTION: ExtractedPrescription = {
  id: 'rx-demo-1',
  doctor: 'Dr. Srinivas Rao',
  clinic: 'Sri Sai Clinic, Vijayawada (SIMULATED)',
  date: '10 Dec 2026',
  simulated: true,
  archived: false,
  readerLabel: { te: 'లోకల్ / క్లౌడ్ రీడర్ (నమూనా · SIMULATED)', en: 'OCR/VLM Reader (Sample · SIMULATED)' },
  medicines: [
    {
      id: 'm1',
      name: 'Metformin',
      strength: '500 mg',
      frequency: '1-0-1',
      timing: { te: 'భోజనం తర్వాత', en: 'After food' },
      duration: '30 days',
      explanation: {
        te: 'షుగర్ (మధుమేహం) నియంత్రణ కోసం ఉదయం మరియు రాత్రి భోజనం తర్వాత వేసుకోవాలి.',
        en: 'Taken after breakfast and dinner to help manage blood sugar levels.',
      },
      flags: { name: 'uncertain', strength: 'ok', frequency: 'ok' },
      readerSuggestion: 'Local OCR read "Metf0rmin 500mg" — please confirm Metformin 500mg',
      suggestions: ['Metformin 500 mg', 'Metoprolol 50 mg'],
      readerComparison: {
        local: 'Metf0rmin 500mg',
        cloud: 'Metformin 500mg',
        reason: {
          te: "కారణం: చేతిరాతలో 'o' అక్షరం '0' లా కనిపించింది. సరైన పేరును ఎంచుకోండి.",
          en: "Reason: Handwriting made 'o' look like '0'. Choose the correct medicine name.",
        },
      },
    },
    {
      id: 'm2',
      name: 'Amlodipine',
      strength: '5 mg',
      frequency: '1-0-0',
      timing: { te: 'భోజనం తర్వాత', en: 'After food' },
      duration: '30 days',
      explanation: {
        te: 'రక్తపోటు (BP) నియంత్రణ కోసం ప్రతిరోజూ ఉదయం ఒకే సమయానికి వేసుకోవాలి.',
        en: 'Taken once every morning at the same time for blood pressure control.',
      },
      flags: { name: 'ok', strength: 'ok', frequency: 'ok' },
    },
    {
      id: 'm3',
      name: 'Paracetamol',
      strength: '650 mg',
      frequency: 'SOS',
      timing: { te: 'అవసరమైతే భోజనం తర్వాత', en: 'As needed, after food' },
      duration: '90 days',
      explanation: {
        te: 'జ్వరం లేదా ఒళ్లు నొప్పులు ఉన్నప్పుడు మాత్రమే భోజనం తర్వాత వేసుకోవాలి.',
        en: 'Taken only when needed for fever or body pain, after food.',
      },
      flags: { name: 'ok', strength: 'ok', frequency: 'unreadable', duration: 'uncertain' },
      readerSuggestion: '90 days looks unusually long for Paracetamol — verify if 5 days',
      unusualWarning: {
        te: 'కారణం: Paracetamol సాధారణంగా 5–7 రోజులకు ఇస్తారు. 90 రోజులు సరిపోతుందా లేదా 5 రోజులా?',
        en: 'Reason: Paracetamol is usually prescribed for 5–7 days. Please verify 90 days vs 5 days.',
      },
    },
  ],
}

export const SAMPLE_ARCHIVED_PRESCRIPTION: ExtractedPrescription = {
  id: 'rx-demo-2',
  doctor: 'Dr. Padmavathi',
  clinic: 'Care PHC (SIMULATED)',
  date: '02 Dec 2026',
  simulated: true,
  archived: true,
  readerLabel: { te: 'స్థానిక రీడర్ (నమూనా · SIMULATED)', en: 'Local Reader (Sample · SIMULATED)' },
  medicines: [
    {
      id: 'm4',
      name: 'Paracetamol',
      strength: '650 mg',
      frequency: 'SOS',
      timing: { te: 'అవసరమైనప్పుడు', en: 'As needed' },
      duration: '5 days',
      explanation: {
        te: 'జ్వరం వచ్చినప్పుడు భోజనం తర్వాత వేసుకోవాలి.',
        en: 'Take after food if fever occurs.',
      },
      flags: { name: 'ok', strength: 'ok', frequency: 'ok' },
    },
    {
      id: 'm5',
      name: 'Cetirizine',
      strength: '10 mg',
      frequency: '0-0-1',
      timing: { te: 'రాత్రి భోజనం తర్వాత', en: 'After dinner' },
      duration: '5 days',
      explanation: {
        te: 'జలుబు మరియు అలర్జీ తగ్గడానికి రాత్రి పడుకునే ముందు వేసుకోవాలి.',
        en: 'Take once at night for cold and allergy relief.',
      },
      flags: { name: 'ok', strength: 'ok', frequency: 'ok' },
    },
  ],
}

export const SAMPLE_REMINDERS: ReminderDose[] = [
  {
    id: 'r1',
    medicineId: 'm1',
    medicineName: 'Metformin 500 mg',
    time: '08:00',
    status: 'pending',
    mealTag: { te: 'ఉదయం · భోజనం తర్వాత', en: 'Morning · After food' },
  },
  {
    id: 'r2',
    medicineId: 'm2',
    medicineName: 'Amlodipine 5 mg',
    time: '08:05',
    status: 'taken',
    mealTag: { te: 'ఉదయం తీసుకున్నారు', en: 'Morning · Taken' },
  },
  {
    id: 'r3',
    medicineId: 'm1',
    medicineName: 'Metformin 500 mg (నిన్న రాత్రి)',
    time: '21:00',
    status: 'missed',
    mealTag: { te: 'రాత్రి · రెండుసార్లు వేసుకోకండి', en: 'Night · Do not double up' },
  },
  {
    id: 'r4',
    medicineId: 'm1',
    medicineName: 'Metformin 500 mg (రాత్రి)',
    time: '20:30',
    status: 'upcoming',
    mealTag: { te: 'రాత్రి · భోజనం తర్వాత', en: 'Night · After food' },
  },
]

export const SAMPLE_SOS_LOGS: SosDose[] = [
  {
    id: 'sos-1',
    medicineName: 'Paracetamol 650 mg',
    when: 'Yesterday · 04:15 PM',
    reason: 'Mild fever',
  },
]
