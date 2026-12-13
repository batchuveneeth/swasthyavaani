import type { FlowState } from '../domain/flow'
import type { Lang } from '../domain/types'
import { QUESTIONS, TIERS, readBack, t } from '../i18n/strings'

/** Split into sentences so each utterance stays short (some Chrome versions cut off long ones). */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.?!।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** What the app says aloud on the current screen. */
export function promptSentences(state: FlowState, lang: Lang): string[] {
  const lines: string[] = []
  switch (state.step) {
    case 'welcome':
      lines.push(t(lang, 'greeting'), t(lang, 'homeSpoken'))
      break
    case 'who':
      lines.push(t(lang, 'whoQ'))
      break
    case 'describe':
      lines.push(t(lang, 'describeQ'))
      break
    case 'confirm':
      lines.push(t(lang, 'confirmQ'), readBack(state.symptoms, state.uncertainPain, state.answers.duration, lang))
      break
    case 'clarify':
      lines.push(t(lang, 'clarifyQ'))
      break
    case 'followup':
      if (state.question) lines.push(QUESTIONS[state.question][lang])
      break
    case 'result':
      if (state.result) lines.push(state.aiMessage ?? TIERS[state.result.tier].message[lang], t(lang, 'disclaimer'))
      break
  }
  return lines.flatMap(splitSentences)
}
