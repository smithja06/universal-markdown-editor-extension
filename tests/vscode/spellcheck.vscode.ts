import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'
import { test } from './desktop'

function folio(page: Page) {
  return page.locator('iframe.webview:visible').first().contentFrame().locator('iframe#active-frame').contentFrame()
}

test('spell check shares the user dictionary across editors and window reloads, and follows the setting', async ({ desktop }) => {
  const { page, workspace, command, restart } = desktop
  await writeFile(join(workspace, 'notes.md'), '# Notes\n\nA sentance about Zorbly.\n')
  await writeFile(join(workspace, 'plain.txt'), 'Zorbly said helo\n')
  await command('open', { file: 'notes.md', editor: 'folio' })
  let frame = folio(page)
  await expect(frame.locator('.folio-misspelled')).toHaveText(['sentance', 'Zorbly'])

  await frame.locator('.folio-misspelled', { hasText: 'Zorbly' }).click({ button: 'right' })
  await frame.getByRole('menuitem', { name: 'Add “Zorbly” to dictionary' }).click()
  await expect(frame.locator('.folio-misspelled')).toHaveText(['sentance'])

  // A second Folio editor uses the same dictionary.
  await command('open', { file: 'plain.txt', editor: 'folio.txt' })
  frame = folio(page)
  await expect(frame.getByRole('textbox', { name: 'Plain text editor' })).toContainText('Zorbly said helo')
  await expect(frame.locator('.folio-misspelled')).toHaveText(['helo'])

  // The dictionary survives a window reload.
  await restart('window')
  await command('open', { file: 'notes.md', editor: 'folio' })
  frame = folio(page)
  await expect(frame.getByRole('heading', { name: 'Notes' })).toBeVisible()
  await expect(frame.locator('.folio-misspelled')).toHaveText(['sentance'])

  // The command and the setting turn checking off and on in open editors.
  await command('runCommand', { id: 'folio.toggleSpellCheck' })
  await expect(frame.locator('.folio-misspelled')).toHaveCount(0)
  await command('setting', { section: 'folio.spellCheck', key: 'enabled', value: 'true' })
  await expect(frame.locator('.folio-misspelled')).toHaveText(['sentance'])

  // Words from Code Spell Checker's workspace settings are accepted, without that extension installed.
  await mkdir(join(workspace, '.vscode'), { recursive: true })
  await writeFile(join(workspace, '.vscode', 'settings.json'), JSON.stringify({ 'cSpell.words': ['sentance'] }))
  await expect(frame.locator('.folio-misspelled')).toHaveCount(0)
})
