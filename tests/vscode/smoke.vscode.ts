// Release smoke tests. They run against the development build, the packaged VSIX (FOLIO_TEST_VSIX) and the published
// Marketplace version (FOLIO_TEST_MARKETPLACE), so they use only behavior every one of those installs shares.
import { readFile, writeFile } from 'node:fs/promises'
import { arch, platform } from 'node:os'
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'
import { writeDocx } from '../../src/document/formats/docx/write'
import { createWorkbook } from '../../src/document/formats/spreadsheet/model'
import { processSpreadsheet } from '../../src/document/formats/spreadsheet/xlsx'
import { extensionManifest, test } from './desktop'

const endOfLine = process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End'

function folio(page: Page) {
  return page.locator('iframe.webview:visible').first().contentFrame().locator('iframe#active-frame').contentFrame()
}

test('@smoke runs natively in a local extension host of the expected version', async ({ desktop }) => {
  const { command } = desktop
  const runtime = await command<{ platform: string; arch: string; vscode: string; remote: string | null }>('runtime')
  console.log(`Extension host: ${runtime.platform} ${runtime.arch}, VS Code ${runtime.vscode}; runner: ${platform()} ${arch()}`)
  expect(runtime.platform).toBe(process.platform)
  expect(runtime.remote).toBeNull()
  expect(runtime.arch).toBe(process.env.FOLIO_EXPECT_ARCH ?? process.arch)
  if (process.env.FOLIO_EXPECT_VSCODE && process.env.FOLIO_EXPECT_VSCODE !== 'stable') expect(runtime.vscode).toBe(process.env.FOLIO_EXPECT_VSCODE)
  await writeFile(join(desktop.workspace, 'activate.md'), '# Activate\n')
  await command('open', { file: 'activate.md', editor: 'folio' })
  await expect(folio(desktop.page).getByRole('heading', { name: 'Activate' })).toBeVisible()
  await expect.poll(() => command('folioActive')).toBe(true)
  expect(await command('folioVersion')).toBe(process.env.FOLIO_EXPECT_VERSION ?? extensionManifest.version)
})

test('@smoke Markdown opens, edits, saves and reopens', async ({ desktop }) => {
  const { page, workspace, command, read } = desktop
  const path = join(workspace, 'smoke.md')
  await writeFile(path, '# Smoke heading\n\nUntouched  *paragraph*.\n')
  await command('open', { file: 'smoke.md', editor: 'folio' })
  const frame = folio(page)
  await frame.getByRole('heading', { name: 'Smoke heading' }).click()
  await page.keyboard.press(endOfLine)
  await page.keyboard.insertText(' saved')
  await expect.poll(async () => (await read('smoke.md')).dirty).toBe(true)
  await command('save')
  await expect.poll(async () => readFile(path, 'utf8')).toBe('# Smoke heading saved\n\nUntouched  *paragraph*.\n')
  await command('close')
  await command('open', { file: 'smoke.md', editor: 'folio' })
  await expect(folio(page).getByRole('heading', { name: 'Smoke heading saved' })).toBeVisible()
})

test('@smoke TXT opens, edits, saves and reopens', async ({ desktop }) => {
  const { page, workspace, command } = desktop
  const path = join(workspace, 'smoke.txt')
  await writeFile(path, 'first line\nsecond line\n')
  await command('open', { file: 'smoke.txt', editor: 'folio.txt' })
  const editor = folio(page).getByRole('textbox', { name: 'Plain text editor' })
  await expect(editor).toContainText('first line')
  await editor.click()
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home')
  await page.keyboard.press(endOfLine)
  await page.keyboard.insertText(' edited')
  await command('save')
  await expect.poll(async () => readFile(path, 'utf8')).toBe('first line edited\nsecond line\n')
  await command('close')
  await command('open', { file: 'smoke.txt', editor: 'folio.txt' })
  await expect(folio(page).getByRole('textbox', { name: 'Plain text editor' })).toContainText('first line edited')
})

test('@smoke DOCX and XLSX open in their editors and accept edits', async ({ desktop }) => {
  const { page, workspace, command } = desktop
  await writeFile(join(workspace, 'smoke.docx'), writeDocx({ type: 'doc', content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Smoke document' }] },
  ] }))
  await command('open', { file: 'smoke.docx', editor: 'folio.docx' })
  const docx = folio(page)
  await docx.getByRole('heading', { name: 'Smoke document' }).click()
  await page.keyboard.press(endOfLine)
  await page.keyboard.insertText(' edited')
  await expect(docx.getByRole('heading', { name: 'Smoke document edited' })).toBeVisible()
  await expect.poll(() => command('activeTabDirty')).toBe(true)

  const workbook = createWorkbook('xlsx')
  workbook.sheets[0].cells.A1 = { kind: 'text', value: 'Smoke cell' }
  const wasm = new Uint8Array(await readFile('node_modules/@ironcalc/wasm-xlsx/wasm_bg.wasm'))
  const written = processSpreadsheet({ operation: 'write', workbook }, wasm)
  if (written.operation !== 'write') throw new Error(written.message)
  await writeFile(join(workspace, 'smoke.xlsx'), written.bytes)
  await command('open', { file: 'smoke.xlsx', editor: 'folio.xlsx' })
  const grid = folio(page)
  await expect(grid.getByRole('gridcell', { name: 'A1 Smoke cell' })).toBeVisible()
  await grid.getByRole('gridcell', { name: /^B2(?: |$)/ }).dblclick()
  const input = grid.getByRole('textbox', { name: 'Edit B2', exact: true })
  await input.fill('=2*21')
  await input.press('Enter')
  await expect(grid.getByRole('gridcell', { name: /^B2 42/ })).toBeVisible()
})
