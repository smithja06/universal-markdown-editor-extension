import { spellChecker } from './checker'
import { addUserWord, setSpellingEnabled } from './settings'

export interface SpellingMenuTarget {
  word: string
  /** Viewport point to open at. */
  x: number
  y: number
  /** Undefined when the editor is read-only. */
  replace?: (text: string) => void
  /** Focus returns here when the menu closes. */
  focus: () => void
  /** Element whose themed ancestor hosts the menu. */
  anchor: Element
}

let close: (() => void) | undefined

export const spellingMenuOpen = () => !!close

/**
 * Folio's spelling menu: up to five suggestions, Add to dictionary, Ignore and Turn off spell check. It is a real
 * menu for keyboard and screen reader users: arrow keys, Home and End move, Enter chooses, Escape and Tab close.
 */
export async function openSpellingMenu(target: SpellingMenuTarget) {
  close?.()
  const host = target.anchor.closest('.app') ?? document.body
  const menu = document.createElement('div')
  menu.className = 'dropdown spelling-menu'
  menu.setAttribute('role', 'menu')
  menu.setAttribute('aria-label', `Spelling: ${target.word}`)
  menu.style.position = 'fixed'
  menu.style.left = `${target.x}px`
  menu.style.top = `${target.y}px`
  menu.style.zIndex = '1000'

  let closed = false
  const finish = (refocus = true) => {
    if (closed) return
    closed = true
    close = undefined
    menu.remove()
    document.removeEventListener('pointerdown', outside, true)
    document.removeEventListener('keydown', escape, true)
    window.removeEventListener('blur', blur)
    if (refocus) target.focus()
  }
  const outside = (event: Event) => { if (!menu.contains(event.target as Node)) finish(false) }
  const blur = () => finish(false)
  // Escape closes the menu even before suggestions arrive and focus moves into it.
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    finish()
  }
  close = () => finish(false)

  const item = (label: string, run?: () => void) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('role', 'menuitem')
    button.tabIndex = -1
    button.textContent = label
    if (!run) button.disabled = true
    else button.addEventListener('click', () => { finish(); run() })
    menu.append(button)
    return button
  }
  const separator = () => {
    const line = document.createElement('div')
    line.setAttribute('role', 'separator')
    line.className = 'spelling-menu-separator'
    menu.append(line)
  }

  const status = item('Finding suggestions…')
  host.append(menu)
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('keydown', escape, true)
  window.addEventListener('blur', blur)
  menu.addEventListener('keydown', event => {
    const items = [...menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    const move = (next: number) => { event.preventDefault(); items[(next + items.length) % items.length]?.focus() }
    if (event.key === 'ArrowDown') move(index + 1)
    else if (event.key === 'ArrowUp') move(index - 1)
    else if (event.key === 'Home') move(0)
    else if (event.key === 'End') move(items.length - 1)
    else if (event.key === 'Tab') { event.preventDefault(); finish() }
  })

  const suggestions = target.replace ? await spellChecker.suggest(target.word).catch(() => []) : []
  if (closed) return
  status.remove()
  if (target.replace) {
    if (!suggestions.length) item('No suggestions')
    for (const suggestion of suggestions) item(suggestion, () => target.replace?.(suggestion))
    separator()
  }
  item(`Add “${target.word}” to dictionary`, () => addUserWord(target.word))
  item(`Ignore “${target.word}”`, () => spellChecker.ignore(target.word))
  separator()
  item('Turn off spell check', () => setSpellingEnabled(false))

  // Keep the menu inside the viewport.
  const bounds = menu.getBoundingClientRect()
  menu.style.left = `${Math.max(4, Math.min(target.x, innerWidth - bounds.width - 4))}px`
  menu.style.top = `${target.y + bounds.height > innerHeight - 4 ? Math.max(4, target.y - bounds.height) : target.y}px`
  menu.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
}
