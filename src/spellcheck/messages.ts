export type SpellRequest =
  | { id: number; type: 'check'; words: string[] }
  | { id: number; type: 'suggest'; word: string }
  | { id: number; type: 'words'; words: string[] }

export type SpellReply =
  | { id: number; type: 'check'; misspelled: string[] }
  | { id: number; type: 'suggest'; suggestions: string[] }
  | { id: number; type: 'words' }
  | { id: number; type: 'error'; message: string }
