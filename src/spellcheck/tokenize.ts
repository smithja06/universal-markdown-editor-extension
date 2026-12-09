/** A word to check and its UTF-16 offsets in the text it came from. */
export interface WordToken { word: string; from: number; to: number }

// Letters with inner apostrophes or hyphens: don't, rock-'n'-roll, café. Straight and typographic apostrophes count.
const word = /\p{L}[\p{L}\p{M}]*(?:['’-][\p{L}\p{M}]+)*/gu
// Spans that are never checked: URLs, email addresses, file paths and Windows paths.
const skipped = /\b(?:[a-z][a-z\d+.-]*:\/\/|www\.)\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:~|\.{1,2})?(?:\/[\w.@-]+){2,}\/?|\b[a-z]:\\\S+|\b[\w-]+\.[a-z][a-z\d]{0,4}\b(?![\w-])/giu

/** Words that are identifiers or acronyms rather than prose. */
export function isSkippedWord(text: string) {
  if (text.length < 2 || text.length > 48) return true
  if (/\d/.test(text)) return true
  const letters = text.replace(/[^\p{L}]/gu, '')
  if (letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) return true
  // camelCase and PascalCase with an inner capital: getElementById, iPhone, McDonald stays checked by the dictionary.
  if (/\p{Ll}\p{Lu}/u.test(text) && !/^(?:Mc|Mac|O’|O')\p{Lu}/u.test(text)) return true
  if (/_/.test(text)) return true
  return false
}

/** Splits prose into checkable words, leaving out URLs, emails, paths, identifiers, acronyms and words with digits. */
export function tokenize(text: string): WordToken[] {
  const ranges: [number, number][] = []
  for (const match of text.matchAll(skipped)) ranges.push([match.index, match.index + match[0].length])
  const tokens: WordToken[] = []
  let range = 0
  for (const match of text.matchAll(word)) {
    const from = match.index
    const to = from + match[0].length
    while (range < ranges.length && ranges[range][1] <= from) range++
    if (range < ranges.length && ranges[range][0] < to) continue
    // Identifiers glued to digits or underscores (v2beta, snake_case) are skipped as a whole.
    const before = text[from - 1] ?? ''
    const after = text[to] ?? ''
    if (/[\d_]/.test(before) || /[\d_]/.test(after)) continue
    let token = match[0]
    let end = to
    // A trailing hyphen or apostrophe is punctuation, not part of the word.
    while (/['’-]$/.test(token)) { token = token.slice(0, -1); end-- }
    if (isSkippedWord(token)) continue
    tokens.push({ word: token, from, to: end })
  }
  return tokens
}

/** The dictionary form Folio stores for a user word: trimmed, NFC, typographic apostrophes made straight. */
export function normalizeWord(text: string) {
  return text.trim().normalize('NFC').replace(/’/g, "'")
}
