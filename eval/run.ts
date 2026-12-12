import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { serviceFromEnv } from '../ai-server/config'
import { mergeUnderstanding } from '../src/ai/merge'
import type { AiUnderstanding } from '../src/ai/types'
import { parseTranscript } from '../src/domain/parser'
import { CASES } from '../src/eval/cases'
import { formatReport, scoreCase, summarise, type CaseScore } from '../src/eval/score'

/*
 * Understanding eval: rules alone vs AI + rules, on the synthetic Telugu test set.
 *   npm run eval            (AI runs when ANTHROPIC_API_KEY is set, or SWASTHYA_AI=on after `ant auth login`)
 * Writes eval/results/latest.md and a dated JSON file. Each AI run makes one model call per sentence.
 * Run from the project root (npm scripts do).
 */

const outDir = join(process.cwd(), 'eval', 'results')
// Low concurrency: the Gemini free tier has tight per-minute limits.
const CONCURRENCY = 2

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
  const { service, reason } = serviceFromEnv(process.env)
  const model = service ? `${service.provider}/${service.model}` : null
  console.log(service ? `Running ${CASES.length} sentences: rules only, then AI + rules (${model})…` : `AI off (${reason}): running rules only on ${CASES.length} sentences.`)

  let aiFailures = 0
  const aiResults: (AiUnderstanding | null)[] = service
    ? await mapLimit(CASES, CONCURRENCY, async (c) => {
        const res = await service.understand({ transcript: c.text, patient: c.patient })
        if (!res.ok) {
          aiFailures += 1
          console.warn(`  ${c.id}: AI failed (${res.error}); scored with rules only`)
          return null
        }
        return res.value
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
