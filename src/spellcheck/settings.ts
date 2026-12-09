import { normalizeWord } from './tokenize'
import { maximumSpellingWords as maximumWords, normalizeSpelling, spellingMessageKey, spellingMetaName, spellingRequestKey, spellingStorageKey as storageKey, type SpellingChange, type SpellingState } from './state'

export type { SpellingState } from './state'

type Listener = (state: SpellingState) => void
const listeners = new Set<Listener>()
let send: ((change: SpellingChange) => void) | undefined
let current = normalizeSpelling(undefined)

function publish(next: SpellingState) {
  current = next
  for (const listener of listeners) listener(next)
}

function initial() {
  try {
    const content = document.querySelector(`meta[name="${spellingMetaName}"]`)?.getAttribute('content')
    if (content) return normalizeSpelling(JSON.parse(content))
    return normalizeSpelling(JSON.parse(localStorage.getItem(storageKey) ?? 'null'))
  } catch { return normalizeSpelling(undefined) }
}
current = typeof document === 'undefined' ? current : initial()

/** Follow the extension host's spelling state and send this webview's changes to it. */
export function connectWebviewSpelling(post: (message: unknown) => void) {
  send = change => { try { post({ [spellingMessageKey]: change }) } catch { /* Keep the local change. */ } }
  const receive = (event: MessageEvent<unknown>) => {
    if (event.origin === 'null' || event.origin !== window.origin) return
    const data = event.data
    if (data && typeof data === 'object' && spellingMessageKey in data) publish(normalizeSpelling((data as Record<string, unknown>)[spellingMessageKey]))
  }
  window.addEventListener('message', receive)
  try { post({ [spellingRequestKey]: true }) } catch { /* Keep the embedded state. */ }
  return () => window.removeEventListener('message', receive)
}

function change(update: SpellingChange, next: SpellingState) {
  publish(next)
  if (send) send(update)
  else try { localStorage.setItem(storageKey, JSON.stringify({ enabled: next.enabled, words: next.words })) } catch { /* Session only. */ }
}

export const spellingState = () => current

export function onSpelling(listener: Listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function addUserWord(word: string) {
  const normalized = normalizeWord(word)
  if (!normalized || current.words.includes(normalized)) return
  change({ addWord: normalized }, { ...current, words: [...current.words, normalized].slice(-maximumWords) })
}

export function setSpellingEnabled(enabled: boolean) {
  if (current.enabled === enabled) return
  change({ enabled }, { ...current, enabled })
}
