import nspell from 'nspell'
import { normalizeWord } from './tokenize'

export interface SpellEngine {
  correct(word: string): boolean
  suggest(word: string, limit?: number): string[]
  setUserWords(words: readonly string[]): void
}

/** A Hunspell-compatible checker over an affix file, a dictionary and the user's own words. */
export function createSpellEngine(aff: string, dic: string): SpellEngine {
  const speller = nspell(aff, dic)
  let user = new Set<string>()
  const known = (word: string) => user.has(word) || user.has(word.toLowerCase())
  return {
    correct(raw) {
      const word = normalizeWord(raw)
      if (known(word)) return true
      if (speller.correct(word)) return true
      // Hyphenated compounds are correct when each part is.
      if (word.includes('-')) return word.split('-').every(part => !part || known(part) || speller.correct(part))
      return false
    },
    suggest(raw, limit = 5) {
      return speller.suggest(normalizeWord(raw)).slice(0, limit)
    },
    setUserWords(words) {
      user = new Set(words.flatMap(word => [normalizeWord(word), normalizeWord(word).toLowerCase()]))
    },
  }
}
