import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createSpellEngine } from './engine'
import { normalizeWord, tokenize } from './tokenize'

const words = (text: string) => tokenize(text).map(token => token.word)

describe('tokenize', () => {
  it('finds prose words with offsets, apostrophes, hyphens and accents', () => {
    const text = "Don't re-enter the café’s well-known menu-"
    expect(words(text)).toEqual(["Don't", 're-enter', 'the', 'café’s', 'well-known', 'menu'])
    for (const token of tokenize(text)) expect(text.slice(token.from, token.to)).toBe(token.word)
  })

  it('skips URLs, emails, paths, file names, acronyms, identifiers and words with digits', () => {
    const text = 'Visit https://exampel.com/pathh or www.exampel.org, mail someone@exampel.com, open ./src/mian.ts, ' +
      'C:\\Users\\docz\\file.txt and README.md. NASA and HTTPS ship getElementById, snake_case, v2beta and mp3.'
    expect(words(text)).toEqual(['Visit', 'or', 'mail', 'open', 'and', 'and', 'ship', 'and'])
  })

  it('normalizes stored user words', () => {
    expect(normalizeWord('  Folio’s ')).toBe("Folio's")
    expect(normalizeWord('Cafe\u0301')).toBe('Caf\u00e9')
  })
})

describe('createSpellEngine', () => {
  const directory = 'node_modules/dictionary-en/'
  const engine = createSpellEngine(readFileSync(directory + 'index.aff', 'utf8'), readFileSync(directory + 'index.dic', 'utf8'))

  it('accepts dictionary words, possessives, capitalized words and compounds', () => {
    for (const word of ['spreadsheet', 'Markdown', 'don’t', "isn't", 'well-known', 'Paris', 'editor’s']) expect(engine.correct(word), word).toBe(true)
    expect(engine.correct('colour')).toBe(false)
  })

  it('flags misspellings and suggests corrections first', () => {
    expect(engine.correct('recieve')).toBe(false)
    expect(engine.suggest('recieve')).toContain('receive')
    expect(engine.suggest('teh').length).toBeLessThanOrEqual(5)
  })

  it('accepts user words in any case and with typographic apostrophes', () => {
    engine.setUserWords(['Folio', 'Zzyzxville', "IronCalc's"])
    expect(engine.correct('Folio')).toBe(true)
    expect(engine.correct('folio')).toBe(true)
    expect(engine.correct('zzyzxville')).toBe(true)
    expect(engine.correct('IronCalc’s')).toBe(true)
    engine.setUserWords([])
    expect(engine.correct('Zzyzxville')).toBe(false)
  })
})
