import { containsTerm, findTerm, normalize } from './normalize'
import { GENERIC_PAIN, SYMPTOMS, isNegatable } from './symptoms'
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

/**
 * Whole Telugu/transliterated negation words that may follow a symptom.
 * Matched exactly (so "లేదా" = "or" and "తగ్గలేదు" = "not easing" do NOT negate).
 */
const TE_NEGATIONS = new Set(['లేదు', 'లేవు', 'లేదండి', 'లేవండి', 'లేనేలేదు', 'కాదు', 'కాదండి', 'ledu', 'levu', 'ledhu', 'kadu'])
/** Words allowed between a symptom and its negation ("దగ్గు ఏమీ లేదు"). Any other word breaks the link. */
const NEGATION_FILLERS = new Set(['ఏమీ', 'ఏమి', 'ఏం', 'ఏదీ', 'అసలు', 'కూడా', 'అంటూ'])
/** English negations directly before a symptom ("no fever", "without cough"). */
const EN_NEGATION_BEFORE = new Set(['no', 'not', 'without', 'nil'])
/** "don't have fever" style: auxiliary + have. "never had X like this" is NOT a negation. */
const EN_NEGATED_AUX = new Set(["don't", 'dont', "doesn't", 'doesnt', "didn't", 'didnt'])
const EN_HAVE = new Set(['have', 'has', 'had', 'get', 'feel'])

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
  if (span.id !== 'pain' && !isNegatable(span.id)) return false

  const clauseStart = Math.max(0, ...breaks.filter((b) => b.end <= span.start).map((b) => b.end))
  const clauseEnd = Math.min(text.length, ...breaks.filter((b) => b.start >= span.end).map((b) => b.start))
  const nextStart = Math.min(clauseEnd, ...others.filter((o) => o.start >= span.end).map((o) => o.start))
  const prevEnd = Math.max(clauseStart, ...others.filter((o) => o.end <= span.start).map((o) => o.end))

  // Telugu: the negation must follow the symptom directly (fillers like "ఏమీ" allowed).
  for (const w of words(text.slice(span.end, nextStart)).slice(0, 3)) {
    if (TE_NEGATIONS.has(w)) return true
    if (!NEGATION_FILLERS.has(w)) break
  }

  // English: the negation must come directly before the symptom.
  const before = words(text.slice(prevEnd, span.start))
  let i = before.length - 1
  if (before[i] === 'any') i--
  const last = before[i]
  if (last && EN_NEGATION_BEFORE.has(last)) return true
  const prev = before[i - 1]
  return Boolean(last && prev && EN_HAVE.has(last) && EN_NEGATED_AUX.has(prev))
}

const DURATION_RANK: Record<Duration, number> = { today: 0, days2to3: 1, over3: 2 }

const TODAY_TERMS = ['ఈరోజు', 'ఈ రోజు', 'ఇవాళ', 'ఇవ్వాళ', 'ఇప్పుడే', 'ఉదయం నుంచి', 'ఉదయం నుండి', 'గంట', 'today', 'this morning', 'since morning', 'hour', 'hours', 'ivala']
const DAYS2TO3_TERMS = ['నిన్న', 'మొన్న', 'yesterday', 'ninna']
const OVER3_TERMS = [
  'వారం', 'వారాలు', 'నెల', 'నెలలు', 'చాలా రోజు', 'చాలా కాలం', 'పైగా', 'రోజుల కంటే ఎక్కువ', 'రోజులు దాటి',
  'week', 'weeks', 'month', 'months', 'many days', 'long time', 'more than',
]

const TE_NUMBER_STEMS: [string, number][] = [
  ['ఒక్క', 1], ['ఒక', 1], ['రెండ', 2], ['మూడ', 3], ['నాలుగ', 4], ['ఐద', 5], ['అయిద', 5],
  ['ఆర', 6], ['ఏడ', 7], ['ఎనిమిద', 8], ['తొమ్మిద', 9], ['పద', 10],
]
const EN_NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }

// Number words must start a word (lookbehind: not preceded by a Telugu letter).
const TE_DAYS = new RegExp(`(?<![\\u0C00-\\u0C7F])(${TE_NUMBER_STEMS.map(([s]) => s).join('|')}|\\d+)[^\\s,]{0,4}\\s?రోజ`, 'g')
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
  mild: ['కొంచెం', 'కొద్దిగా', 'కాస్త', 'తక్కువ', 'తేలిక', 'mild', 'slight', 'slightly', 'konchem'],
  moderate: ['మధ్యస్థ', 'ఓ మాదిరి', 'ఒక మాదిరి', 'మామూలు', 'moderate', 'medium'],
  severe: ['చాలా ఎక్కువ', 'ఎక్కువ', 'తీవ్ర', 'భరించలేని', 'భరించలేక', 'చాలా నొప్పి', 'చాలా బాధ', 'severe', 'very bad', 'unbearable', 'terrible', 'extreme', 'ekkuva'],
}

function maxSeverity(levels: Severity[]): Severity | undefined {
  return levels.reduce<Severity | undefined>((best, l) => (!best || SEVERITY_RANK[l] > SEVERITY_RANK[best] ? l : best), undefined)
}

/** Highest severity word anywhere in the text: used for a direct answer to "how bad is it?". */
export function extractSeverity(text: string): Severity | undefined {
  const found = (Object.keys(SEVERITY_TERMS) as Severity[]).filter((level) =>
    SEVERITY_TERMS[level].some((t) => containsTerm(text, normalize(t))),
  )
  return maxSeverity(found)
}

/**
 * Severity from a free description: only words right next to a symptom count
 * ("కొంచెం జలుబు", "severe headache"), so "my little son", "ate less food" don't skip the question.
 */
function severityNearSymptoms(text: string, spans: Span[]): Severity | undefined {
  const found: Severity[] = []
  for (const level of Object.keys(SEVERITY_TERMS) as Severity[]) {
    for (const raw of SEVERITY_TERMS[level]) {
      const term = normalize(raw)
      for (const start of findTerm(text, term)) {
        const end = start + term.length
        const adjacent = spans.some((s) => {
          const gap = end <= s.start ? text.slice(end, s.start) : s.end <= start ? text.slice(s.end, start) : ''
          return !gap.includes(',') && words(gap).length <= 1
        })
        if (adjacent) found.push(level)
      }
    }
  }
  return maxSeverity(found)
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
  const severity = severityNearSymptoms(text, spans)
  if (severity) result.severity = severity
  return result
}
