import * as vscode from 'vscode'
import { normalizeSpelling, spellingMessageKey, spellingMetaName, spellingRequestKey, type SpellingState } from '../../src/spellcheck/state'

const wordsKey = 'folio.spelling.words.v1'
let memento: vscode.Memento | undefined
const panels = new Set<vscode.WebviewPanel>()

const configuration = () => vscode.workspace.getConfiguration('folio.spellCheck')

/** Words from Code Spell Checker's settings, read-only, when the user keeps that option on. */
function cSpellWords() {
  if (!configuration().get<boolean>('useCodeSpellCheckerWords', true)) return []
  const cSpell = vscode.workspace.getConfiguration('cSpell')
  return [...cSpell.get<unknown[]>('words', []), ...cSpell.get<unknown[]>('userWords', [])]
}

export function currentSpelling(): SpellingState {
  return normalizeSpelling({ enabled: configuration().get<boolean>('enabled', true), words: memento?.get(wordsKey, []), external: cSpellWords() })
}

const send = (panel: vscode.WebviewPanel) => {
  void Promise.resolve(panel.webview.postMessage({ [spellingMessageKey]: currentSpelling() })).catch(() => undefined)
}
const broadcast = () => { for (const panel of panels) send(panel) }

export function setSpellCheckEnabled(enabled: boolean) {
  return configuration().update('enabled', enabled, vscode.ConfigurationTarget.Global)
}

/** The user dictionary lives in global state so every Folio editor in every window shares it. */
export function initializeSpelling(context: vscode.ExtensionContext) {
  memento = context.globalState
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration('folio.spellCheck') || event.affectsConfiguration('cSpell.words') || event.affectsConfiguration('cSpell.userWords')) broadcast()
    }),
    vscode.commands.registerCommand('folio.toggleSpellCheck', () => setSpellCheckEnabled(!currentSpelling().enabled)),
  )
}

export function attachSpelling(panel: vscode.WebviewPanel) {
  panels.add(panel)
  const listener = panel.webview.onDidReceiveMessage(async (incoming: unknown) => {
    if (!incoming || typeof incoming !== 'object') return
    if (spellingRequestKey in incoming) { send(panel); return }
    const change = (incoming as Record<string, unknown>)[spellingMessageKey]
    if (!change || typeof change !== 'object') return
    if ('enabled' in change && typeof change.enabled === 'boolean') await setSpellCheckEnabled(change.enabled).then(undefined, () => undefined)
    else if ('addWord' in change && typeof change.addWord === 'string') {
      const words = currentSpelling().words
      const next = normalizeSpelling({ words: [...words, change.addWord] }).words
      if (next.length !== words.length) await Promise.resolve(memento?.update(wordsKey, next)).catch(() => undefined)
      broadcast()
    }
  })
  const closed = panel.onDidDispose(() => {
    panels.delete(panel)
    listener.dispose()
    closed.dispose()
  })
}

/** The initial state is embedded in the page so the first check already uses it. */
export const spellingMeta = () => `<meta name="${spellingMetaName}" content="${JSON.stringify(currentSpelling()).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}">`
