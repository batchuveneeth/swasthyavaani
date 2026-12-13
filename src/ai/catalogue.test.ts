import { describe, expect, it } from 'vitest'
import { SYMPTOMS } from '../domain/symptoms'
import backendJson from '../../server/app/triage_ai/symptoms.json'

// The backend triage AI prompt uses its own copy of the symptom list. Keep it identical to the rules.

const backend = backendJson as {
  symptoms: { id: string; emergency: boolean; te: string; en: string; meaning: string }[]
}

describe('backend symptom catalogue', () => {
  it('matches src/domain/symptoms.ts (ids, emergency flags, labels)', () => {
    expect(backend.symptoms.map(({ id, emergency, te, en }) => ({ id, emergency, te, en }))).toEqual(
      SYMPTOMS.map((s) => ({ id: s.id, emergency: s.emergency, te: s.label.te, en: s.label.en })),
    )
  })

  it('gives every symptom a meaning for the model', () => {
    for (const s of backend.symptoms) expect(s.meaning.length, s.id).toBeGreaterThan(3)
  })
})
