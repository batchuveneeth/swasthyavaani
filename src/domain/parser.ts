import { containsTerm, findTerm, normalize } from './normalize'
import { GENERIC_PAIN, SYMPTOMS } from './symptoms'
import type { Duration, Severity, SymptomId } from './types'

export interface ParseResult {
  /** Detected, non-negated symptoms in order of first appearance. */
  symptoms: SymptomId[]
  /** Symptoms mentioned with a negation ("ఛాతీ నొప్పి లేదు", "no chest pain"). Never counted. */
  negated: SymptomId[]
  /** Pain mentioned without a body part: the app must ask where. */
  uncertain: 'pain'[]
  duration?: Duration
  severity?: Severity
}

interface Span {
  id: SymptomId | 'pain'
  start: number
  end: number
}

/** Telugu negation stems, checked at the start of the words right after a symptom. */
const TE_NEGATION_STEMS = ['లేద', 'లేవు', 'లేని', 'కాదు', 'ledu', 'levu', 'ledhu', 'kadu']
/** English negations, checked in the words right before a symptom. */
const EN_NEGATION_BEFORE = new Set(['no', 'not', "don't", 'dont', "doesn't", "didn't", 'without', 'never', 'nil'])
const NEGATION_WINDOW = 3

const CLAUSE_SEPARATORS = /,|(?<=^|\s)(?:కానీ|కాని|మరియు|but|and)(?=\s|$)/g

function clauseBreaks(text: string): { start: number; end: number }[] {
  return [...text.matchAll(CLAUSE_SEPARATORS)].map((m) => ({ start: m.index, end: m.index + m[0].length }))
}

function words(slice: string): string[] {
  return slice.split(/\s+/).filter(Boolean)
}

function findSymptomSpans(text: string): Span[] {
  const all: Span[] = []
  for (const s of SYMPTOMS) {
    for (const v of s.variants) {
      for (const start of findTerm(text, v)) all.push({ id: s.id, start, end: start + v.length })
    }
  }
  // Prefer earlier, then longer matches; drop matches fully inside an accepted longer one
  // (e.g. "తీవ్ర గాయం" wins over "గాయం", "కళ్ళు తిరిగి పడిపో" over "కళ్ళు తిర").
  all.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start))
  const accepted: Span[] = []
  for (const m of all) {
    if (!accepted.some((a) => a.start <= m.start && m.end <= a.end)) accepted.push(m)
  }
  return accepted
}

function isNegated(text: string, span: Span, others: Span[], breaks: { start: number; end: number }[]): boolean {
  const clauseStart = Math.max(0, ...breaks.filter((b) => b.end <= span.start).map((b) => b.end))
  const clauseEnd = Math.min(text.length, ...breaks.filter((b) => b.start >= span.end).map((b) => b.start))
  const nextStart = Math.min(clauseEnd, ...others.filter((o) => o.start >= span.end).map((o) => o.start))
  const prevEnd = Math.max(clauseStart, ...others.filter((o) => o.end <= span.start).map((o) => o.end))

  const after = words(text.slice(span.end, nextStart)).slice(0, NEGATION_WINDOW)
  if (after.some((w) => TE_NEGATION_STEMS.some((stem) => w.startsWith(stem)))) return true

  const before = words(text.slice(prevEnd, span.start)).slice(-NEGATION_WINDOW)
  return before.some((w) => EN_NEGATION_BEFORE.has(w))
}

const DURATION_RANK: Record<Duration, number> = { today: 0, days2to3: 1, over3: 2 }

const TODAY_TERMS = ['ఈరోజు', 'ఈ రోజు', 'ఇవాళ', 'ఇవ్వాళ', 'ఇప్పుడే', 'ఉదయం నుంచి', 'ఉదయం నుండి', 'గంట', 'today', 'this morning', 'since morning', 'hour', 'hours', 'ivala']
const DAYS2TO3_TERMS = ['నిన్న', 'మొన్న', 'yesterday', 'ninna']
const OVER3_TERMS = ['వారం', 'వారాలు', 'నెల', 'నెలలు', 'చాలా రోజు', 'చాలా కాలం', 'పైగా', 'week', 'weeks', 'month', 'months', 'many days', 'long time', 'more than']

const TE_NUMBER_STEMS: [string, number][] = [
  ['ఒక్క', 1], ['ఒక', 1], ['రెండ', 2], ['మూడ', 3], ['నాలుగ', 4], ['ఐద', 5], ['అయిద', 5],
  ['ఆర', 6], ['ఏడ', 7], ['ఎనిమిద', 8], ['తొమ్మిద', 9], ['పద', 10],
]
const EN_NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }

const TE_DAYS = new RegExp(`(${TE_NUMBER_STEMS.map(([s]) => s).join('|')}|\\d+)[^\\s,]{0,4}\\s?రోజ`, 'g')
const EN_DAYS = /(?<![a-z0-9])(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*days?(?![a-z])/g

function bucketForDays(n: number): Duration {
  if (n <= 1) return 'today'
  if (n <= 3) return 'days2to3'
  return 'over3'
}

function numberValue(token: string): number {
  if (/^\d+$/.test(token)) return Number(token)
  const te = TE_NUMBER_STEMS.find(([stem]) => stem === token)
  if (te) return te[1]
  return EN_NUMBERS[token] ?? 0
}

/** Longest duration mentioned in already-normalised text (cautious when several are mentioned). */
export function extractDuration(text: string): Duration | undefined {
  const found: Duration[] = []
  if (TODAY_TERMS.some((t) => containsTerm(text, t))) found.push('today')
  if (DAYS2TO3_TERMS.some((t) => containsTerm(text, t))) found.push('days2to3')
  if (OVER3_TERMS.some((t) => containsTerm(text, t))) found.push('over3')
  for (const m of text.matchAll(TE_DAYS)) found.push(bucketForDays(numberValue(m[1] ?? '')))
  for (const m of text.matchAll(EN_DAYS)) found.push(bucketForDays(numberValue(m[1] ?? '')))
  if (found.length === 0) return undefined
  return found.reduce((a, b) => (DURATION_RANK[b] > DURATION_RANK[a] ? b : a))
}

const SEVERITY_RANK: Record<Severity, number> = { mild: 0, moderate: 1, severe: 2 }
const SEVERITY_TERMS: Record<Severity, string[]> = {
  mild: ['కొంచెం', 'కొద్దిగా', 'కాస్త', 'తక్కువ', 'తేలిక', 'mild', 'slight', 'slightly', 'little', 'konchem'],
  moderate: ['మధ్యస్థ', 'ఓ మాదిరి', 'ఒక మాదిరి', 'మామూలు', 'moderate', 'medium'],
  severe: ['చాలా ఎక్కువ', 'ఎక్కువ', 'తీవ్ర', 'భరించలేని', 'భరించలేక', 'చాలా నొప్పి', 'చాలా బాధ', 'severe', 'very bad', 'unbearable', 'terrible', 'extreme', 'ekkuva'],
}

/** Highest severity mentioned in already-normalised text. Plain "చాలా" (very) alone is not a severity answer. */
export function extractSeverity(text: string): Severity | undefined {
  let best: Severity | undefined
  for (const level of Object.keys(SEVERITY_TERMS) as Severity[]) {
    if (SEVERITY_TERMS[level].some((t) => containsTerm(text, normalize(t)))) {
      if (!best || SEVERITY_RANK[level] > SEVERITY_RANK[best]) best = level
    }
  }
  return best
}

export function parseTranscript(raw: string): ParseResult {
  const text = normalize(raw)
  const result: ParseResult = { symptoms: [], negated: [], uncertain: [] }
  if (!text) return result

  const breaks = clauseBreaks(text)
  const spans = findSymptomSpans(text)

  for (const span of spans) {
    const id = span.id as SymptomId
    const others = spans.filter((o) => o !== span)
    const bucket = isNegated(text, span, others, breaks) ? result.negated : result.symptoms
    if (!bucket.includes(id)) bucket.push(id)
  }
  // A symptom both affirmed and negated (e.g. "జ్వరం ఉంది ... జ్వరం లేదు") counts as present: cautious.
  result.negated = result.negated.filter((id) => !result.symptoms.includes(id))

  for (const term of GENERIC_PAIN) {
    for (const start of findTerm(text, term)) {
      const pain: Span = { id: 'pain', start, end: start + term.length }
      const insideKnown = spans.some((s) => s.start <= pain.start && pain.end <= s.end)
      if (!insideKnown && !isNegated(text, pain, spans, breaks) && result.uncertain.length === 0) {
        result.uncertain.push('pain')
      }
    }
  }

  const duration = extractDuration(text)
  if (duration) result.duration = duration
  const severity = extractSeverity(text)
  if (severity) result.severity = severity
  return result
}
