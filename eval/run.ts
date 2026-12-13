import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mergeUnderstanding } from '../src/ai/merge'
import type { AiUnderstanding } from '../src/ai/types'
import { parseUnderstanding } from '../src/ai/validate'
import { parseTranscript } from '../src/domain/parser'
import { CASES } from '../src/eval/cases'
import { formatReport, scoreCase, summarise, type CaseScore } from '../src/eval/score'

/*
 * Understanding eval: rules alone vs AI + rules, on the synthetic Telugu test set.
 *   npm run eval   (start the backend first; the AI part runs when its triage AI is on)
 *   EVAL_API=http://host:8000 npm run eval   to use another backend
 * Writes eval/results/latest.md and a dated JSON file. Each AI run makes one model call per sentence.
 * Run from the project root (npm scripts do).
 */

const outDir = join(process.cwd(), 'eval', 'results')
const API = process.env.EVAL_API ?? 'http://127.0.0.1:8000'
// One request at a time, paced under the backend's 30/min limit and the Gemini free-tier limits.
const CONCURRENCY = 1
const PACE_MS = 2500

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function aiStatus(): Promise<{ on: boolean; model: string | null; reason: string }> {
  try {
    const res = await fetch(`${API}/api/triage/status`)
    const body = (await res.json()) as { enabled?: boolean; provider?: string; model?: string }
    return body.enabled ? { on: true, model: `${body.provider}/${body.model}`, reason: '' } : { on: false, model: null, reason: 'triage AI is off in the backend' }
  } catch {
    return { on: false, model: null, reason: `backend not reachable at ${API}` }
  }
}

async function understand(transcript: string, patient: string | null): Promise<AiUnderstanding | null> {
  try {
    const res = await fetch(`${API}/api/triage/understand`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript, patient }),
    })
    return res.ok ? parseUnderstanding(await res.json()) : null
  } catch {
    return null
  }
}

async function mapLimit<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i]!)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

async function main(): Promise<void> {
  const status = await aiStatus()
  const service = status.on
  const { model, reason } = status
  console.log(service ? `Running ${CASES.length} sentences: rules only, then AI + rules (${model})…` : `AI off (${reason}): running rules only on ${CASES.length} sentences.`)

  let aiFailures = 0
  const aiResults: (AiUnderstanding | null)[] = service
    ? await mapLimit(CASES, CONCURRENCY, async (c) => {
        const res = await understand(c.text, c.patient)
        await sleep(PACE_MS)
        if (!res) {
          aiFailures += 1
          console.warn(`  ${c.id}: AI failed; scored with rules only`)
        }
        return res
      })
    : CASES.map(() => null)

  const rows = CASES.map((c, i) => {
    const rules = parseTranscript(c.text)
    const rulesScore = scoreCase(c, rules)
    const hybridScore: CaseScore | null = service ? scoreCase(c, mergeUnderstanding(rules, aiResults[i] ?? null)) : null
    return { c, rules: rulesScore, hybrid: hybridScore, ai: aiResults[i] ?? null }
  })

  const rulesSummary = summarise(rows.map((r) => r.rules), CASES)
  const hybridSummary = service ? summarise(rows.map((r) => r.hybrid!), CASES) : null
  const date = new Date().toISOString()
  const report = formatReport({ rules: rulesSummary, hybrid: hybridSummary, model, aiFailures, date: date.slice(0, 16).replace('T', ' '), rows })

  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'latest.md'), report + '\n')
  writeFileSync(
    join(outDir, `${date.replace(/[:.]/g, '-')}.json`),
    JSON.stringify({ date, model, aiFailures, rules: rulesSummary, hybrid: hybridSummary, rows }, null, 2),
  )

  console.log('\n' + report.split('\n## Every sentence')[0])
  console.log(`\nFull report: eval/results/latest.md`)
}

main().catch((error: unknown) => {
  console.error('Eval failed:', error instanceof Error ? error.message : error)
  process.exit(1)
})
