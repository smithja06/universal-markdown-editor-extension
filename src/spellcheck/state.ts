import { normalizeWord } from './tokenize'

/** Spell check preferences shared by every Folio editor: VS Code global state in the extension, localStorage in the app. */
export interface SpellingState {
  enabled: boolean
  /** Words the user added to Folio's dictionary. */
  words: string[]
  /** Read-only words from Code Spell Checker's cSpell.words and cSpell.userWords settings. */
  external: string[]
}

export const spellingMessageKey = 'folioSpelling'
export const spellingRequestKey = 'folioSpellingRequest'
export const spellingMetaName = 'folio-spelling'
export const spellingStorageKey = 'folio.spelling.v1'
export const maximumSpellingWords = 5000

const words = (value: unknown) => Array.isArray(value)
  ? [...new Set(value.filter((word): word is string => typeof word === 'string').map(normalizeWord).filter(word => word && word.length <= 64))].slice(0, maximumSpellingWords)
  : []

export function normalizeSpelling(value: unknown): SpellingState {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  return { enabled: input.enabled !== false, words: words(input.words), external: words(input.external) }
}

/** A change a webview asks the extension host to make. */
export type SpellingChange = { addWord: string } | { enabled: boolean }

