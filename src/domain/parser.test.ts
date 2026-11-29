import { describe, expect, it } from 'vitest'
import { parseTranscript } from './parser'

describe('parseTranscript: symptoms', () => {
  it.each([
    ['జ్వరం', 'fever'],
    ['జ్వరము', 'fever'],
    ['ఫీవర్', 'fever'],
    ['నాకు fever గా ఉంది', 'fever'],
    ['తలనొప్పిగా ఉంది', 'headache'],
    ['తల నొప్పి', 'headache'],
    ['headache', 'headache'],
    ['దగ్గు వస్తోంది', 'cough'],
    ['కడుపులో నొప్పి', 'stomach_pain'],
    ['వాంతులు అవుతున్నాయి', 'vomiting'],
    ['loose motions', 'diarrhoea'],
    ['పాము కరిచింది', 'snake_bite'],
    ['పురుగుల మందు తాగాడు', 'poison'],
    ['ఫిట్స్ వచ్చాయి', 'seizure'],
    ['jwaram undi', 'fever'],
  ])('detects %s as %s', (text, id) => {
    expect(parseTranscript(text).symptoms).toContain(id)
  })

  it('returns symptoms in order of appearance without duplicates', () => {
    const r = parseTranscript('రెండు రోజులుగా జ్వరం, తలనొప్పిగా ఉంది, జ్వరం ఎక్కువ')
    expect(r.symptoms).toEqual(['fever', 'headache'])
  })

  it('does not match English variants inside other words', () => {
    expect(parseTranscript('do not scold me').symptoms).not.toContain('cold')
  })

  it('returns nothing for empty or unrelated text', () => {
    expect(parseTranscript('').symptoms).toEqual([])
    expect(parseTranscript('ఈరోజు వాతావరణం బాగుంది').symptoms).toEqual([])
  })

  it('detects chest heaviness and breathing difficulty together', () => {
    const r = parseTranscript('ఛాతీలో బరువుగా ఉంది, ఊపిరి ఆడటం లేదు')
    expect(r.symptoms).toEqual(['chest_pain', 'breathing'])
    expect(r.negated).toEqual([])
  })
})

describe('parseTranscript: negation', () => {
  it('does not count a Telugu-negated symptom', () => {
    const r = parseTranscript('జ్వరం ఉంది కానీ ఛాతీ నొప్పి లేదు')
    expect(r.symptoms).toEqual(['fever'])
    expect(r.negated).toEqual(['chest_pain'])
  })

  it('handles negation attached without a space', () => {
    const r = parseTranscript('దగ్గులేదు, జ్వరం ఉంది')
    expect(r.symptoms).toEqual(['fever'])
    expect(r.negated).toEqual(['cough'])
  })

  it('does not count an English-negated symptom', () => {
    const r = parseTranscript('no chest pain but fever')
    expect(r.symptoms).toEqual(['fever'])
    expect(r.negated).toEqual(['chest_pain'])
  })

  it("treats \"don't have\" as negation", () => {
    expect(parseTranscript("i don't have fever").negated).toEqual(['fever'])
  })

  it('does not let a negation inside another symptom phrase negate the previous symptom', () => {
    const r = parseTranscript('జ్వరం ఊపిరి ఆడటం లేదు')
    expect(r.symptoms).toEqual(['fever', 'breathing'])
    expect(r.negated).toEqual([])
  })
})

describe('parseTranscript: negation must not drop real emergencies (review findings)', () => {
  it.each([
    ['ఛాతీ నొప్పి తగ్గడం లేదు', 'chest_pain'], // chest pain is not easing
    ['రక్తస్రావం ఆగడం లేదు', 'bleeding'], // bleeding won't stop
    ['ఫిట్స్ ఆగడం లేదు', 'seizure'], // fits won't stop
    ['ఛాతీలో నొప్పి లేదా బరువుగా ఉంది', 'chest_pain'], // "or", not "no"
    ['ఛాతీ నొప్పి ఉంది ఆకలి లేదు', 'chest_pain'], // no appetite, not no chest pain
    ['ఛాతీ నొప్పి ఉంది డబ్బులు లేవు', 'chest_pain'],
    ["i've never had chest pain like this before", 'chest_pain'],
    ['not feeling well chest pain since morning', 'chest_pain'],
    ['పాము కాటు లేదు', 'snake_bite'], // emergencies not re-asked later are never auto-negated
  ])('"%s" keeps %s', (text, id) => {
    expect(parseTranscript(text).symptoms).toContain(id)
  })

  it('still negates a symptom when the negation directly follows it', () => {
    expect(parseTranscript('జ్వరం ఉంది దగ్గు ఏమీ లేదు').negated).toEqual(['cough'])
  })

  it('negates high BP but never drops blood in vomit', () => {
    expect(parseTranscript('బీపీ ఎక్కువ లేదు').negated).toEqual(['high_bp'])
    expect(parseTranscript('వాంతుల్లో రక్తం లేదు').symptoms).toContain('vomiting_blood')
  })
})

describe('parseTranscript: more emergency phrasings (review findings)', () => {
  it.each([
    ['ఊపిరి ఆడటంలేదు', 'breathing'],
    ['ఊపిరి అందటం లేదు', 'breathing'],
    ['ఊపిరి సరిగా ఆడటం లేదు', 'breathing'],
    ['not able to breathe', 'breathing'],
    ['it is hard to breathe', 'breathing'],
    ['గుండెపోటు వచ్చినట్లుంది', 'chest_pain'],
    ['heart attack', 'chest_pain'],
    ['స్పృహలో లేడు', 'fainting'],
    ['not responding', 'fainting'],
    ['ఒక వైపు చచ్చుబడింది', 'stroke'],
    ['చేయి పడిపోయింది', 'stroke'],
    ['his arm is suddenly weak', 'stroke'],
    ['పక్షవాతం', 'stroke'],
    ['చనిపోవాలని ఉంది', 'self_harm'],
    ['i want to kill myself', 'self_harm'],
    ['వాంతుల్లో రక్తం వచ్చింది', 'vomiting_blood'],
    ['vomit blood', 'vomiting_blood'],
    ['పెదవులు వాచిపోయాయి', 'allergic_swelling'],
    ['swollen lips', 'allergic_swelling'],
    ['అకస్మాత్తుగా తలనొప్పి వచ్చింది', 'sudden_severe_headache'],
    ['thunderclap headache', 'sudden_severe_headache'],
  ])('"%s" → %s', (text, id) => {
    expect(parseTranscript(text).symptoms).toContain(id)
  })
})

describe('parseTranscript: additional red-flag and risk phrasings', () => {
  it.each([
    ['మెడ బిగుసుకుపోయింది', 'neck_stiffness'],
    ['stiff neck', 'neck_stiffness'],
    ['శరీరంపై దద్దుర్లు', 'rash'],
    ['skin rash', 'rash'],
    ['బీపీ ఎక్కువగా ఉంది', 'high_bp'],
    ['high blood pressure', 'high_bp'],
    ['నీరు తాగడం లేదు', 'dehydration'],
    ['dehydrated', 'dehydration'],
  ])('"%s" → %s', (text, id) => {
    expect(parseTranscript(text).symptoms).toContain(id)
  })
})

describe('parseTranscript: severity only when next to a symptom (review findings)', () => {
  it('ignores severity words that are not about a symptom', () => {
    expect(parseTranscript('my little son has fever').severity).toBeUndefined()
    expect(parseTranscript('కొంచెం కూడా తగ్గలేదు జ్వరం').severity).toBeUndefined()
    expect(parseTranscript('ఆహారం తక్కువ తిన్నాను, తలనొప్పి ఈరోజు').severity).toBeUndefined()
  })

  it('reads "more than three days" as over 3 days', () => {
    expect(parseTranscript('మూడు రోజుల కంటే ఎక్కువ రోజులుగా దగ్గు').duration).toBe('over3')
  })
})

describe('parseTranscript: uncertain matches', () => {
  it('flags generic pain that is not tied to a body part', () => {
    const r = parseTranscript('నొప్పిగా ఉంది')
    expect(r.symptoms).toEqual([])
    expect(r.uncertain).toEqual(['pain'])
  })

  it('does not flag pain that is part of a known symptom', () => {
    expect(parseTranscript('తలనొప్పి').uncertain).toEqual([])
  })

  it('does not flag negated generic pain', () => {
    expect(parseTranscript('నొప్పి లేదు').uncertain).toEqual([])
  })
})

describe('parseTranscript: duration', () => {
  it.each([
    ['ఈరోజు ఉదయం నుంచి జ్వరం', 'today'],
    ['నిన్నటి నుంచి జలుబు', 'days2to3'],
    ['రెండు రోజులుగా దగ్గు', 'days2to3'],
    ['రెండ్రోజులుగా దగ్గు', 'days2to3'],
    ['2 రోజులు', 'days2to3'],
    ['నాలుగు రోజులుగా జ్వరం', 'over3'],
    ['వారం రోజులుగా దగ్గు', 'over3'],
    ['fever for 5 days', 'over3'],
    ['3 రోజులకు పైగా', 'over3'],
    ['since yesterday', 'days2to3'],
  ])('reads "%s" as %s', (text, bucket) => {
    expect(parseTranscript(text).duration).toBe(bucket)
  })

  it('leaves duration undefined when not mentioned', () => {
    expect(parseTranscript('జ్వరం').duration).toBeUndefined()
  })

  it('picks the longest duration when several are mentioned', () => {
    expect(parseTranscript('నిన్న నుంచి దగ్గు, వారం నుంచి జ్వరం').duration).toBe('over3')
  })
})

describe('parseTranscript: severity', () => {
  it.each([
    ['కొంచెం తలనొప్పి', 'mild'],
    ['భరించలేని తలనొప్పి', 'severe'],
    ['severe headache', 'severe'],
    ['తలనొప్పి మధ్యస్థంగా ఉంది', 'moderate'],
  ])('reads "%s" as %s', (text, level) => {
    expect(parseTranscript(text).severity).toBe(level)
  })

  it('does not treat "చాలా నీరసం" (very weak) as a severity answer', () => {
    expect(parseTranscript('చాలా నీరసంగా ఉంది').severity).toBeUndefined()
  })
})
