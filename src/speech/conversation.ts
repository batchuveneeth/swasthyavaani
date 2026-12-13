import type { Lang } from '../domain/types'
import { AUDIO_BLOCKED, NOTICES } from '../i18n/strings'
import type { VoiceController } from './controller'

export interface ConversationState {
  speaking: boolean
  listening: boolean
  interim: string
  /** Why the last answer did not work; shown on screen as well as spoken. */
  message: string | null
}

export const IDLE: ConversationState = { speaking: false, listening: false, interim: '', message: null }

interface Turn {
  sentences: string[]
  listen: boolean
  /** Returns false when the words were not understood, so the app asks again. */
  onText: (text: string) => boolean
}

const MAX_MISSES = 2
const LOW_CONFIDENCE = 0.6

/** A spoken step: say something, listen, act on the answer; ask again when unclear, then fall back to the buttons. */
export class Conversation {
  private turn: Turn | null = null
  private seq = 0
  private misses = 0
  private micBlocked = false
  private state = IDLE

  constructor(
    private readonly controller: VoiceController,
    private readonly lang: Lang,
    private readonly canSpeak: boolean,
    private readonly onState: (s: ConversationState) => void,
  ) {}

  ask(turn: Turn): void {
    this.turn = turn
    this.misses = 0
    this.set({ message: null })
    void this.run(turn.sentences, turn.listen)
  }

  /** Says something without changing the current question. */
  say(sentences: string[]): void {
    void this.run(sentences, false)
  }

  replay(): void {
    if (this.turn) void this.run(this.turn.sentences, this.turn.listen)
  }

  tapMic(): void {
    if (this.state.listening) return this.stop()
    this.micBlocked = false
    this.misses = 0
    void this.listen()
  }

  stop(): void {
    this.seq++
    this.controller.stopListening()
    this.controller.cancelSpeech()
    this.set({ speaking: false, listening: false, interim: '' })
  }

  private set(patch: Partial<ConversationState>): void {
    this.state = { ...this.state, ...patch }
    this.onState(this.state)
  }

  private async run(sentences: string[], listenAfter: boolean): Promise<void> {
    const seq = ++this.seq
    this.controller.stopListening()
    if (!this.canSpeak) return this.set({ speaking: false, listening: false })
    this.set({ speaking: true, listening: false, interim: '' })
    const res = await this.controller.say(sentences, this.lang === 'te' ? 'te-IN' : 'en-IN')
    if (seq !== this.seq) return
    this.set({ speaking: false })
    if (res.blocked) return this.set({ message: AUDIO_BLOCKED[this.lang] })
    if (res.finished && listenAfter && !this.micBlocked && this.controller.recognitionSupported) await this.listen()
  }

  private async listen(): Promise<void> {
    const seq = ++this.seq
    this.set({ speaking: false, listening: true, interim: '', message: null })
    const out = await this.controller.listen(this.lang === 'te' ? 'te-IN' : 'en-IN', (interim) => {
      if (seq === this.seq) this.set({ interim })
    })
    if (seq !== this.seq) return
    this.set({ listening: false })
    if (out.kind === 'cancelled') return
    if (out.kind === 'error' && out.notice !== 'noise') {
      if (out.notice === 'permissionDenied' || out.notice === 'unsupported') this.micBlocked = true
      return this.tell(NOTICES[out.notice][this.lang], false)
    }
    if (out.kind === 'final' && !(out.confidence !== null && out.confidence < LOW_CONFIDENCE) && this.turn?.onText(out.text)) {
      this.misses = 0
      return
    }
    this.misses++
    if (this.misses > MAX_MISSES) {
      this.misses = 0
      return this.tell(NOTICES.tapOptions[this.lang], false)
    }
    this.tell(NOTICES[out.kind === 'silence' ? 'silence' : 'reask'][this.lang], true)
  }

  private tell(message: string, listenAfter: boolean): void {
    this.set({ message })
    void this.run([message], listenAfter)
  }
}
