import type { DemoId } from './types'

export interface DemoScenario {
  id: DemoId
  /** What the user "says" (Telugu, as speech recognition would return it). */
  transcript: string
  /** English subtitle for judges who don't read Telugu. */
  subtitle: string
}

/** SIMULATED scripted inputs so every pathway can be shown without a microphone. */
export const DEMO_SCENARIOS: readonly DemoScenario[] = [
  { id: 'emergency', transcript: 'నాకు ఛాతీలో నొప్పిగా ఉంది, ఊపిరి ఆడటం లేదు', subtitle: 'I have chest pain and I can’t breathe' },
  { id: 'blood', transcript: 'నాకు వాంతుల్లో రక్తం వచ్చింది', subtitle: 'I vomited blood' },
  { id: 'urgent', transcript: 'నాలుగు రోజులుగా జ్వరం, చాలా నీరసంగా ఉంది', subtitle: 'Fever for four days, feeling very weak' },
  { id: 'nonurgent', transcript: 'నిన్నటి నుంచి కొంచెం జలుబు, తలనొప్పి ఉంది', subtitle: 'A mild cold and headache since yesterday' },
  { id: 'negation', transcript: 'జ్వరం ఉంది కానీ ఛాతీ నొప్పి లేదు', subtitle: 'I have fever but no chest pain' },
]

export function demoById(id: DemoId): DemoScenario {
  const found = DEMO_SCENARIOS.find((d) => d.id === id)
  if (!found) throw new Error(`Unknown demo scenario: ${id}`)
  return found
}
