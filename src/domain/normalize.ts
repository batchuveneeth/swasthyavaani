const ZERO_WIDTH = new RegExp(`[${String.fromCodePoint(0x200b)}-${String.fromCodePoint(0x200d)}${String.fromCodePoint(0xfeff)}]`, "g")
const CURLY_APOSTROPHES = /[’‘`]/g
const QUOTES_AND_BRACKETS = /["“”()[\]{}«»]/g
const SENTENCE_BREAKS = /[.!?;:।॥]+/g
const COMMA_RUNS = /\s*,[\s,]*/g
const WHITESPACE = /\s+/g
const EDGE_SEPARATORS = /^[\s,]+|[\s,]+$/g

/**
 * Normalise speech/typed text for matching:
 * - Unicode NFC (so decomposed Telugu vowel signs match composed ones)
 * - strip zero-width joiners (ZWJ/ZWNJ change rendering, not meaning)
 * - lowercase Latin, strip quotes/brackets, keep apostrophes
 * - turn sentence punctuation into commas (clause breaks used by the parser)
 */
export function normalize(input: string): string {
  return input
    .normalize('NFC')
    .replace(ZERO_WIDTH, '')
    .replace(CURLY_APOSTROPHES, "'")
    .toLowerCase()
    .replace(QUOTES_AND_BRACKETS, ' ')
    .replace(SENTENCE_BREAKS, ',')
    .replace(COMMA_RUNS, ', ')
    .replace(WHITESPACE, ' ')
    .replace(EDGE_SEPARATORS, '')
}

const LATIN_ONLY = /^[a-z0-9' -]+$/

export function isLatin(term: string): boolean {
  return LATIN_ONLY.test(term)
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Regex that matches a Latin term only as a whole word (so "cold" does not match "scold"). */
export function latinWordRegex(term: string): RegExp {
  return new RegExp(`(?<![a-z0-9'])${escapeRegExp(term)}(?![a-z0-9])`, 'g')
}

/**
 * Start indices of `term` in already-normalised `text`.
 * Latin terms match whole words; Telugu terms match as substrings so suffixes
 * (జ్వరంగా, తలనొప్పిగా) still match.
 */
export function findTerm(text: string, term: string): number[] {
  const starts: number[] = []
  if (!term) return starts
  if (isLatin(term)) {
    for (const m of text.matchAll(latinWordRegex(term))) starts.push(m.index)
    return starts
  }
  let from = 0
  for (;;) {
    const i = text.indexOf(term, from)
    if (i === -1) break
    starts.push(i)
    from = i + term.length
  }
  return starts
}

export function containsTerm(text: string, term: string): boolean {
  return findTerm(text, term).length > 0
}
