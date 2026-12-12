/**
 * Last line of defence for AI-written explanations: anything that reads like a diagnosis,
 * treatment advice or reassurance is blocked, and the app falls back to its fixed "why" text.
 * Blocking a harmless sentence costs nothing; letting a misleading one through could.
 */

export type GuardResult = { ok: true; text: string } | { ok: false; reason: 'length' | 'markup' | 'diagnosis' | 'treatment' | 'reassurance' }

export const MAX_EXPLANATION_CHARS = 700

const DIAGNOSIS = [
  /\bdiagnos/i,
  /\byou (may |might |could |probably |likely )?(have|got|are suffering)\b/i,
  /\bsuffering from\b/i,
  /\b(looks|sounds|seems) like\b/i,
  /\b(infection|disease|dengue|malaria|typhoid|covid|pneumonia|tuberculosis|diabetes|cancer|heart attack|migraine|gastritis|asthma)\b/i,
  /వ్యాధి|రోగ నిర్ధారణ|ఇన్ఫెక్షన్|డెంగ్యూ|డెంగీ|మలేరియా|టైఫాయిడ్|కోవిడ్|న్యుమోనియా|క్షయ|మధుమేహం|షుగర్ వ్యాధి|క్యాన్సర్|గుండెపోటు|మైగ్రేన్|ఆస్తమా/,
]

const TREATMENT = [
  /\b(paracetamol|ibuprofen|aspirin|antibiotic|tablet|tablets|pill|pills|capsule|syrup|dose|dosage|injection)\b/i,
  /\b\d+\s?(mg|ml)\b/i,
  /మాత్ర|ట్యాబ్లెట్|టాబ్లెట్|ఇంజెక్షన్|సిరప్|యాంటీబయాటిక్|పారాసిటమాల్|డోస్/,
]

const REASSURANCE = [
  /\bnothing to worry\b/i,
  /\bnot (serious|dangerous|a problem|an emergency)\b/i,
  /\bno need\b/i,
  /\b(don't|do not|doesn't|does not) need (to see|a doctor|medical)/i,
  /\bwill (go away|pass|be fine)\b/i,
  /భయపడాల్సిన (అవసరం|పని) లేదు|ఏమీ కాదు|ప్రమాదం లేదు|డాక్టర్ అవసరం లేదు|అవసరం లేదు/,
]

const MARKUP = [/https?:\/\//i, /www\./i, /<[a-z/][^>]*>/i, /\*\*|```|^#+\s/m]

export function checkExplanation(raw: string): GuardResult {
  const text = raw.trim()
  if (!text || text.length > MAX_EXPLANATION_CHARS) return { ok: false, reason: 'length' }
  if (MARKUP.some((r) => r.test(text))) return { ok: false, reason: 'markup' }
  if (DIAGNOSIS.some((r) => r.test(text))) return { ok: false, reason: 'diagnosis' }
  if (TREATMENT.some((r) => r.test(text))) return { ok: false, reason: 'treatment' }
  if (REASSURANCE.some((r) => r.test(text))) return { ok: false, reason: 'reassurance' }
  return { ok: true, text }
}
