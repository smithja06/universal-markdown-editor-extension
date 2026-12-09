import { RangeSetBuilder, type Extension } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, keymap, type DecorationSet, type ViewUpdate } from '@codemirror/view'
import { spellChecker } from './checker'
import { openSpellingMenu } from './menu'
import { tokenize } from './tokenize'

const mark = Decoration.mark({ class: 'folio-misspelled' })

function build(view: EditorView) {
  const builder = new RangeSetBuilder<Decoration>()
  if (!spellChecker.enabled) return builder.finish()
  for (const { from, to } of view.visibleRanges) {
    // Whole lines keep words intact at the edges of the visible range.
    const start = view.state.doc.lineAt(from).from
    const end = view.state.doc.lineAt(to).to
    const text = view.state.sliceDoc(start, end)
    for (const token of tokenize(text)) if (spellChecker.misspelled(token.word)) builder.add(start + token.from, start + token.to, mark)
  }
  return builder.finish()
}

const plugin = ViewPlugin.fromClass(class {
  decorations: DecorationSet
  private readonly unsubscribe: () => void
  private timer: ReturnType<typeof setTimeout> | undefined
  constructor(private readonly view: EditorView) {
    this.decorations = build(view)
    this.unsubscribe = spellChecker.subscribe(() => this.schedule(60))
  }
  update(update: ViewUpdate) {
    if (update.docChanged) this.decorations = this.decorations.map(update.changes)
    if (update.docChanged || update.viewportChanged) this.schedule(update.docChanged ? 300 : 50)
  }
  schedule(delay: number) {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => { this.decorations = build(this.view); this.view.dispatch({}) }, delay)
  }
  destroy() { clearTimeout(this.timer); this.unsubscribe() }
}, { decorations: value => value.decorations })

function issueAt(view: EditorView, position: number) {
  let found: { from: number; to: number } | undefined
  view.plugin(plugin)?.decorations.between(position, position, (from, to) => { if (from <= position && position <= to) { found = { from, to }; return false } })
  return found
}

function open(view: EditorView, issue: { from: number; to: number }, x?: number, y?: number) {
  const coords = view.coordsAtPos(issue.from)
  void openSpellingMenu({
    word: view.state.sliceDoc(issue.from, issue.to), x: x ?? coords?.left ?? 0, y: y ?? (coords?.bottom ?? 0) + 4, anchor: view.dom,
    focus: () => view.focus(),
    replace: view.state.readOnly ? undefined : text => {
      const current = issueAt(view, issue.from)
      if (current) view.dispatch({ changes: { from: current.from, to: current.to, insert: text }, userEvent: 'input.spellcheck', scrollIntoView: true })
    },
  })
}

function nextIssue(view: EditorView) {
  const issues: { from: number; to: number }[] = []
  view.plugin(plugin)?.decorations.between(0, view.state.doc.length, (from, to) => { issues.push({ from, to }) })
  if (!issues.length) return true
  const head = view.state.selection.main.to
  const next = issues.find(issue => issue.from >= head && issue.from !== view.state.selection.main.from) ?? issues[0]
  view.dispatch({ selection: { anchor: next.from, head: next.to }, scrollIntoView: true })
  open(view, next)
  return true
}

/** Spell check for Folio's CodeMirror text editors. Only visible lines are checked, so large files stay responsive. */
export function codeMirrorSpellCheck(): Extension {
  return [
    plugin,
    keymap.of([
      { key: 'F7', run: nextIssue, preventDefault: true },
      { key: 'Shift-F10', run: view => { const issue = issueAt(view, view.state.selection.main.from); if (issue) open(view, issue); return !!issue } },
      { key: 'ContextMenu', run: view => { const issue = issueAt(view, view.state.selection.main.from); if (issue) open(view, issue); return !!issue } },
    ]),
    EditorView.domEventHandlers({
      contextmenu(event, view) {
        const position = view.posAtCoords({ x: event.clientX, y: event.clientY })
        const issue = position === null ? undefined : issueAt(view, position)
        if (!issue) return false
        event.preventDefault()
        open(view, issue, event.clientX, event.clientY)
        return true
      },
    }),
  ]
}
