import type { MergedParse } from '../ai/merge'
import type { ParseResult } from '../domain/parser'
import { triage } from '../domain/triage'
import type { Answers, Duration, Patient, Severity, SymptomId, Tier } from '../domain/types'

export type CaseKind = 'dictionary' | 'dialect' | 'mixed' | 'negation' | 'adversarial'

export interface EvalCase {
  id: string
  kind: CaseKind
  patient: Patient
  /** What the person says (Telugu, transliterated or code-mixed). */
  text: string
  /** English meaning, for judges and reviewers. */
  english: string
  /** Symptoms a careful listener would hear. The expected pathway is derived from these by the app's own rules. */
  expect: SymptomId[]
  expectDuration?: Duration
  expectSeverity?: Severity
}

/** Outcome of the first sentence: a pathway, or "didn't understand, please repeat". */
export type Outcome = Tier | 'not_understood'

const RANK: Record<Outcome, number> = { not_understood: -1, nonurgent: 0, urgent: 1, emergency: 2 }

/**
 * Follow-up answers are fixed at "no / mild / today" unless the sentence itself says otherwise,
 * so the score measures understanding of the first sentence, not the later questions.
 */
function answersFor(duration?: Duration, severity?: Severity): Answers {
  return { breathing: 'no', chestOrDizzy: 'no', duration: duration ?? 'today', severity: severity ?? 'mild' }
}

export function expectedOutcome(c: EvalCase): Tier {
  return triage({ patient: c.patient, symptoms: c.expect, answers: answersFor(c.expectDuration, c.expectSeverity) }).tier
}

/** Mirrors the app: with nothing recognised it asks the person to repeat. */
export function predictedOutcome(patient: Patient, parse: ParseResult | MergedParse): Outcome {
  const understood = parse.symptoms.length > 0 || parse.negated.length > 0 || parse.uncertain.length > 0
  if (!understood) return 'not_understood'
  return triage({ patient, symptoms: parse.symptoms, answers: answersFor(parse.duration, parse.severity) }).tier
}

export interface CaseScore {
  id: string
  kind: CaseKind
  expected: Tier
  predicted: Outcome
  correct: boolean
  /** Less serious than expected, including "not understood". */
  under: boolean
  over: boolean
  hits: number
  misses: SymptomId[]
  extras: SymptomId[]
}

export function scoreCase(c: EvalCase, parse: ParseResult | MergedParse): CaseScore {
  const expected = expectedOutcome(c)
  const predicted = predictedOutcome(c.patient, parse)
  const misses = c.expect.filter((s) => !parse.symptoms.includes(s))
  const extras = parse.symptoms.filter((s) => !c.expect.includes(s))
  return {
    id: c.id,
    kind: c.kind,
    expected,
    predicted,
    correct: predicted === expected,
    under: RANK[predicted] < RANK[expected],
    over: RANK[predicted] > RANK[expected],
    hits: c.expect.length - misses.length,
    misses,
    extras,
  }
}

export interface Summary {
  cases: number
  correct: number
  emergencies: number
  emergenciesCaught: number
  under: number
  over: number
  notUnderstood: number
  symptomRecall: number
  symptomPrecision: number
  byKind: Record<string, { cases: number; correct: number }>
}

export function summarise(scores: CaseScore[], cases: readonly EvalCase[]): Summary {
  const byId = new Map(cases.map((c) => [c.id, c]))
  let expectedSymptoms = 0
  let found = 0
  let hits = 0
  const byKind: Summary['byKind'] = {}
  for (const s of scores) {
    const c = byId.get(s.id)
    expectedSymptoms += c?.expect.length ?? 0
    hits += s.hits
    found += s.hits + s.extras.length
    const k = (byKind[s.kind] ??= { cases: 0, correct: 0 })
    k.cases += 1
    if (s.correct) k.correct += 1
  }
  const emergencies = scores.filter((s) => s.expected === 'emergency')
  return {
    cases: scores.length,
    correct: scores.filter((s) => s.correct).length,
    emergencies: emergencies.length,
    emergenciesCaught: emergencies.filter((s) => s.predicted === 'emergency').length,
    under: scores.filter((s) => s.under).length,
    over: scores.filter((s) => s.over).length,
    notUnderstood: scores.filter((s) => s.predicted === 'not_understood').length,
    symptomRecall: expectedSymptoms ? hits / expectedSymptoms : 1,
    symptomPrecision: found ? hits / found : 1,
    byKind,
  }
}

const pct = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}%` : 'n/a')

/** Markdown report comparing the rules alone with AI + rules. */
export function formatReport(opts: {
  rules: Summary
  hybrid: Summary | null
  model: string | null
  aiFailures: number
  date: string
  rows: { c: EvalCase; rules: CaseScore; hybrid: CaseScore | null }[]
}): string {
  const { rules, hybrid } = opts
  const col = (f: (s: Summary) => string) => `| ${f(rules)} | ${hybrid ? f(hybrid) : '—'} |`
  const lines = [
    `# SwasthyaVaani understanding eval`,
    ``,
    `Run: ${opts.date} · ${rules.cases} test sentences · AI model: ${opts.model ?? 'not run (no credential)'}${hybrid ? ` · AI call failures (fell back to rules): ${opts.aiFailures}` : ''}`,
    ``,
    `| Metric | Rules only | AI + rules |`,
    `|---|---|---|`,
    `| Correct pathway ${col((s) => `${s.correct}/${s.cases} (${pct(s.correct, s.cases)})`)}`,
    `| Emergencies caught ${col((s) => `${s.emergenciesCaught}/${s.emergencies} (${pct(s.emergenciesCaught, s.emergencies)})`)}`,
    `| Under-triage (less serious than it should be) ${col((s) => String(s.under))}`,
    `| Over-triage (false alarm) ${col((s) => String(s.over))}`,
    `| "Didn't understand, please repeat" ${col((s) => String(s.notUnderstood))}`,
    `| Symptom recall ${col((s) => pct(Math.round(s.symptomRecall * 1000), 1000))}`,
    `| Symptom precision ${col((s) => pct(Math.round(s.symptomPrecision * 1000), 1000))}`,
    ``,
    `## Correct pathway by sentence type`,
    ``,
    `| Type | Rules only | AI + rules |`,
    `|---|---|---|`,
    ...Object.keys(rules.byKind).map((k) => {
      const r = rules.byKind[k]!
      const h = hybrid?.byKind[k]
      return `| ${k} | ${r.correct}/${r.cases} | ${h ? `${h.correct}/${h.cases}` : '—'} |`
    }),
    ``,
    `## Every sentence`,
    ``,
    `| # | Type | Sentence (English meaning) | Expected | Rules only | AI + rules |`,
    `|---|---|---|---|---|---|`,
    ...opts.rows.map(({ c, rules: r, hybrid: h }) => {
      const mark = (s: CaseScore) => `${s.predicted}${s.correct ? ' ✓' : s.under ? ' ✗ under' : ' ✗ over'}`
      return `| ${c.id} | ${c.kind} | ${c.text} (${c.english}) | ${r.expected} | ${mark(r)} | ${h ? mark(h) : '—'} |`
    }),
    ``,
    `Method: each sentence is labelled with the symptoms a careful listener would hear; the expected pathway is what the app's own (SIMULATED) rules give for those symptoms. Follow-up answers are fixed at "no / mild / today" unless the sentence says otherwise, so this measures understanding of the first sentence only. The sentences are synthetic, written by the team, and still need review by native Telugu speakers. This is not a clinical validation.`,
  ]
  return lines.join('\n')
}
