/// <reference lib="webworker" />
// Runs the dictionary off the main thread so typing never waits for checks or suggestions.
import aff from 'folio-dictionary-en/index.aff?raw'
import dic from 'folio-dictionary-en/index.dic?raw'
import { createSpellEngine } from './engine'
import type { SpellReply, SpellRequest } from './messages'

const engine = createSpellEngine(aff, dic)
const scope = self as unknown as DedicatedWorkerGlobalScope

scope.onmessage = (event: MessageEvent<SpellRequest>) => {
  const request = event.data
  let reply: SpellReply
  try {
    if (request.type === 'check') reply = { id: request.id, type: 'check', misspelled: request.words.filter(word => !engine.correct(word)) }
    else if (request.type === 'suggest') reply = { id: request.id, type: 'suggest', suggestions: engine.suggest(request.word) }
    else { engine.setUserWords(request.words); reply = { id: request.id, type: 'words' } }
  } catch (error) {
    reply = { id: request.id, type: 'error', message: error instanceof Error ? error.message : 'Spell check failed.' }
  }
  scope.postMessage(reply)
}
