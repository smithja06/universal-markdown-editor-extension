import type { SpellReply, SpellRequest } from './messages'
import { onSpelling, spellingState } from './settings'

type Pending = { resolve(reply: SpellReply): void; reject(error: Error): void }
type Listener = () => void
type RequestBody = SpellRequest extends infer Request ? Request extends SpellRequest ? Omit<Request, 'id'> : never : never

/**
 * The page's single spell checker. Lookups are synchronous against a cache. Unknown words are batched to the worker,
 * and listeners rerun when their results arrive, so editors never wait for the dictionary.
 */
class SpellChecker {
  private worker: Promise<Worker> | undefined
  private readonly pending = new Map<number, Pending>()
  private readonly results = new Map<string, boolean>()
  private readonly queued = new Set<string>()
  private readonly inFlight = new Set<string>()
  private readonly ignored = new Set<string>()
  private readonly listeners = new Set<Listener>()
  private id = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private failed = false

  constructor() {
    onSpelling(() => {
      if (this.worker) void this.syncWords()
      this.notify()
    })
  }

  get enabled() { return spellingState().enabled && !this.failed && typeof Worker !== 'undefined' }

  /** True when the word is misspelled, false when it is correct, undefined while it is being checked. */
  misspelled(word: string): boolean | undefined {
    if (this.ignored.has(word)) return false
    const correct = this.results.get(word)
    if (correct !== undefined) return !correct
    if (!this.inFlight.has(word)) {
      this.queued.add(word)
      this.timer ??= setTimeout(() => { this.timer = undefined; void this.flush() }, 30)
    }
    return undefined
  }

  async suggest(word: string) {
    const reply = await this.request({ type: 'suggest', word })
    return reply.type === 'suggest' ? reply.suggestions : []
  }

  ignore(word: string) {
    this.ignored.add(word)
    this.notify()
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private notify() { for (const listener of this.listeners) listener() }

  private start() {
    this.worker ??= import('./spell.worker?worker&inline').then(module => {
      const worker = new module.default()
      worker.onmessage = (event: MessageEvent<SpellReply>) => {
        const entry = this.pending.get(event.data.id)
        this.pending.delete(event.data.id)
        if (!entry) return
        if (event.data.type === 'error') entry.reject(new Error(event.data.message))
        else entry.resolve(event.data)
      }
      worker.onerror = () => {
        this.failed = true
        for (const entry of this.pending.values()) entry.reject(new Error('The spell checker stopped.'))
        this.pending.clear()
        this.notify()
      }
      return worker
    })
    return this.worker
  }

  private async request(body: RequestBody): Promise<SpellReply> {
    const worker = await this.start()
    if (!this.synced) await this.syncWords()
    const id = ++this.id
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      worker.postMessage({ ...body, id } as SpellRequest)
    })
  }

  private synced = false

  private async syncWords() {
    this.synced = true
    const { words, external } = spellingState()
    const worker = await this.start()
    const id = ++this.id
    await new Promise<SpellReply>((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      worker.postMessage({ id, type: 'words', words: [...words, ...external] } satisfies SpellRequest)
    })
    // Added words change earlier answers.
    this.results.clear()
    this.notify()
  }

  private async flush() {
    if (!this.enabled || !this.queued.size) return
    const words = [...this.queued].slice(0, 2000)
    for (const word of words) { this.queued.delete(word); this.inFlight.add(word) }
    if (this.queued.size) this.timer ??= setTimeout(() => { this.timer = undefined; void this.flush() }, 0)
    try {
      const reply = await this.request({ type: 'check', words })
      if (reply.type !== 'check') return
      const misspelled = new Set(reply.misspelled)
      for (const word of words) this.results.set(word, !misspelled.has(word))
      if (this.results.size > 200_000) this.results.clear()
      this.notify()
    } catch { /* A stopped worker disables checking; see enabled. */ }
    finally { for (const word of words) this.inFlight.delete(word) }
  }
}

export const spellChecker = /* @__PURE__ */ new SpellChecker()
