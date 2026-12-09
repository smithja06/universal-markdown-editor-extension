import { Extension } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, TextSelection, type EditorState } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import { spellChecker } from './checker'
import { openSpellingMenu } from './menu'
import { tokenize, type WordToken } from './tokenize'

const key = new PluginKey<DecorationSet>('folioSpellCheck')
const skippedMarks = new Set(['code', 'link'])
const blockTokens = new Map<string, WordToken[]>()

/** Checkable text of a textblock, one character per document position, with code, links and atoms blanked out. */
function blockText(node: ProseMirrorNode) {
  let text = ''
  node.forEach(child => {
    if (child.isText && !child.marks.some(mark => skippedMarks.has(mark.type.name))) text += child.text
    else text += ' '.repeat(child.nodeSize)
  })
  return text
}

function tokensFor(text: string) {
  let tokens = blockTokens.get(text)
  if (!tokens) {
    tokens = tokenize(text)
    if (blockTokens.size > 20_000) blockTokens.clear()
    blockTokens.set(text, tokens)
  }
  return tokens
}

function decorate(state: EditorState) {
  if (!spellChecker.enabled) return DecorationSet.empty
  const decorations: Decoration[] = []
  state.doc.descendants((node, position) => {
    if (!node.isTextblock) return true
    if (node.type.spec.code || node.type.name === 'frontMatter') return false
    for (const token of tokensFor(blockText(node))) {
      if (spellChecker.misspelled(token.word)) {
        decorations.push(Decoration.inline(position + 1 + token.from, position + 1 + token.to, { class: 'folio-misspelled' }, { word: token.word }))
      }
    }
    return false
  })
  return DecorationSet.create(state.doc, decorations)
}

function issueAt(view: EditorView, position: number) {
  return key.getState(view.state)?.find(position, position).find(item => item.from <= position && position <= item.to)
}

function open(view: EditorView, issue: Decoration, x?: number, y?: number) {
  const coords = view.coordsAtPos(issue.from)
  void openSpellingMenu({
    word: (issue.spec as { word: string }).word, x: x ?? coords.left, y: y ?? coords.bottom + 4, anchor: view.dom,
    focus: () => view.focus(),
    replace: view.editable ? text => {
      const current = issueAt(view, issue.from)
      if (!current) return
      view.dispatch(view.state.tr.insertText(text, current.from, current.to).scrollIntoView())
    } : undefined,
  })
}

/** Moves to the next misspelled word after the selection, wrapping once, and opens its menu. */
function nextIssue(view: EditorView) {
  const set = key.getState(view.state)
  const all = set?.find() ?? []
  if (!all.length) return false
  const from = view.state.selection.to
  const next = all.find(item => item.from >= from && !(item.from <= view.state.selection.from && view.state.selection.from < item.to)) ?? all[0]
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, next.from, next.to)).scrollIntoView())
  open(view, next)
  return true
}

/** Underlines misspelled words in prose, with Folio's spelling menu on right-click, Shift+F10, the Menu key and F7. */
export const SpellCheck = Extension.create({
  name: 'folioSpellCheck',
  addProseMirrorPlugins() {
    return [new Plugin<DecorationSet>({
      key,
      state: {
        init: (_, state) => decorate(state),
        apply: (transaction, previous) => transaction.getMeta(key) ?? (transaction.docChanged ? previous.map(transaction.mapping, transaction.doc) : previous),
      },
      props: {
        decorations: state => key.getState(state),
        handleDOMEvents: {
          contextmenu(view, event) {
            const position = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
            const issue = position === undefined ? undefined : issueAt(view, position)
            if (!issue) return false
            event.preventDefault()
            open(view, issue, event.clientX, event.clientY)
            return true
          },
        },
        handleKeyDown(view, event) {
          if (event.key === 'F7' && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault()
            return nextIssue(view) || true
          }
          if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
            const issue = issueAt(view, view.state.selection.from)
            if (!issue) return false
            event.preventDefault()
            open(view, issue)
            return true
          }
          return false
        },
      },
      view(view) {
        let timer: ReturnType<typeof setTimeout> | undefined
        let destroyed = false
        const refresh = (delay: number) => {
          clearTimeout(timer)
          timer = setTimeout(() => {
            if (destroyed) return
            view.dispatch(view.state.tr.setMeta(key, decorate(view.state)).setMeta('addToHistory', false))
          }, delay)
        }
        const unsubscribe = spellChecker.subscribe(() => refresh(60))
        refresh(0)
        return {
          update(view, previous) { if (!view.state.doc.eq(previous.doc)) refresh(300) },
          destroy() { destroyed = true; clearTimeout(timer); unsubscribe() },
        }
      },
    })]
  },
})
