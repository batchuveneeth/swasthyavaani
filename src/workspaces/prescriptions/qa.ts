import type { ExtractedPrescription } from '../../domain/prescriptions/types'
import type { Lang } from '../../domain/types'

export interface QAResponse {
  text: string
  uncertain: boolean
  ambiguousMedicines?: string[]
  refusal?: boolean
}

export function answerPrescriptionQuestion(
  text: string,
  lang: Lang,
  rx: ExtractedPrescription | null,
): QAResponse {
  const lower = text.toLowerCase()
  if (!rx) {
    return {
      text: lang === 'te' ? 'ముందు చీటీని నిర్ధారించండి.' : 'Please confirm a prescription first.',
      uncertain: false,
    }
  }

  // Safety boundary: polite refusal on dose changes / doubling doses / diagnosing
  if (
    lower.includes('double') ||
    lower.includes('increase') ||
    lower.includes('skip dose') ||
    lower.includes('change dose') ||
    text.includes('రెండు') ||
    text.includes('మోతాదు మార్చ')
  ) {
    return {
      text:
        lang === 'te'
          ? 'మోతాదు మార్పులు లేదా రెండు మాత్రలు వేసుకోవడం మేము సూచించలేము. దయచేసి మీ డాక్టర్‌ను సంప్రదించండి.'
          : 'SwasthyaVaani cannot recommend dose changes, doubling a missed dose, or making medication decisions. Please ask your doctor.',
      uncertain: false,
      refusal: true,
    }
  }

  // Check if user specifically mentions a medicine on the prescription
  const matchedMed = rx.medicines.find(
    (m) => lower.includes(m.name.toLowerCase()) || (m.name.toLowerCase() === 'metformin' && text.includes('మెట్')),
  )
  if (matchedMed) {
    return {
      text:
        lang === 'te'
          ? `${matchedMed.name} ${matchedMed.strength} — ${matchedMed.frequency} (${matchedMed.timing.te}), ${matchedMed.duration}. ${matchedMed.explanation.te} (SIMULATED సూచన మాత్రమే)`
          : `${matchedMed.name} ${matchedMed.strength} — ${matchedMed.frequency} (${matchedMed.timing.en}), ${matchedMed.duration}. ${matchedMed.explanation.en} (SIMULATED guidance only)`,
      uncertain: matchedMed.flags.frequency === 'unreadable',
    }
  }

  // Ambiguous pronoun or general night/tablet question when multiple medicines exist
  if (
    rx.medicines.length > 1 &&
    (lower.includes('this tablet') ||
      lower.includes('this medicine') ||
      lower.includes('night') ||
      text.includes('ఈ మాత్ర') ||
      text.includes('రాత్రి'))
  ) {
    return {
      text:
        lang === 'te'
          ? 'మీరు ఏ మందు గురించి అడుగుతున్నారు? క్రింది మందులలో ఒకదాన్ని ఎంచుకోండి:'
          : 'Which medicine do you mean? Tap one of the medicines from your prescription:',
      uncertain: true,
      ambiguousMedicines: rx.medicines.map((m) => `${m.name} ${m.strength}`),
    }
  }

  if (lower.includes('food') || lower.includes('meal') || text.includes('భోజనం') || text.includes('తిన')) {
    const afterFood = rx.medicines.filter((m) => m.timing.en.toLowerCase().includes('after') || m.timing.te.includes('తర్వాత'))
    const names = afterFood.map((m) => `${m.name} ${m.strength}`).join(', ')
    return {
      text:
        lang === 'te'
          ? `భోజనం తర్వాత వేసుకోవాల్సిన మందులు: ${names || 'చీటీ ప్రకారం పాటించండి'}. సందేహం ఉంటే డాక్టర్ని అడగండి.`
          : `Medicines listed for after food: ${names || 'Follow the timing written on your script'}. Ask your doctor if unsure.`,
      uncertain: false,
    }
  }

  return {
    text:
      lang === 'te'
        ? 'నేను కేవలం చీటీలో ఉన్న వివరాలను చదవగలను — వైద్య సలహా ఇవ్వను. SIMULATED.'
        : 'I can only read what is written on your confirmed script — not medical advice. SIMULATED.',
    uncertain: false,
  }
}
