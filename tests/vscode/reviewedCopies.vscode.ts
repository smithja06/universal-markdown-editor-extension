// macOS, Linux and other unqualified volumes: DOCX and XLSX Save never writes in place. Folio keeps the draft, explains
// why, and the original stays byte-for-byte unchanged. Windows runs this only with FOLIO_VSCODE_TEST_ROOT on a
// volume that is not a fixed NTFS drive and FOLIO_UNQUALIFIED_VOLUME=1.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'
import { writeDocx } from '../../src/document/formats/docx/write'
import { createWorkbook } from '../../src/document/formats/spreadsheet/model'
import { processSpreadsheet } from '../../src/document/formats/spreadsheet/xlsx'
// Must match saveQualification in extension/src/binarySave.ts, which needs the vscode module and can't be imported here.
const saveQualification = 'Native Save writes in place only for local files on fixed NTFS drives in Windows.'
import { test } from './desktop'

test.skip(process.platform === 'win32' && process.env.FOLIO_UNQUALIFIED_VOLUME !== '1',
  'Windows qualifies native Save on fixed NTFS drives. Set FOLIO_VSCODE_TEST_ROOT to another volume and FOLIO_UNQUALIFIED_VOLUME=1 to run this there.')
test.use({ customDialogs: true })

function folio(page: Page) {
  return page.locator('iframe.webview:visible').first().contentFrame().locator('iframe#active-frame').contentFrame()
}

async function attemptSave(command: (method: string) => Promise<unknown>) {
  await command('startSave')
  await expect.poll(() => command('saveOutcome')).not.toBe('pending')
}

test('DOCX Save keeps the draft and leaves the original unchanged', async ({ desktop }) => {
  const { page, workspace, command } = desktop
  const path = join(workspace, 'reviewed.docx')
  const original = writeDocx({ type: 'doc', content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Reviewed copy' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Body text.' }] },
  ] })
  await writeFile(path, original)
  await command('open', { file: 'reviewed.docx', editor: 'folio.docx' })
  const frame = folio(page)
  await frame.getByRole('heading', { name: 'Reviewed copy' }).click()
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End')
  await page.keyboard.insertText(' edited')
  await expect(frame.getByText('Unsaved · draft recoverable', { exact: true })).toBeVisible()
  await expect(frame.getByText(saveQualification, { exact: false }).first()).toBeVisible()

  await attemptSave(command)
  expect(await readFile(path)).toEqual(Buffer.from(original))
  await expect.poll(() => command('activeTabDirty')).toBe(true)
  await expect(frame.getByRole('heading', { name: 'Reviewed copy edited' })).toBeVisible()
})

test('XLSX Save keeps the draft and leaves the original unchanged', async ({ desktop }) => {
  const { page, workspace, command } = desktop
  const workbook = createWorkbook('xlsx')
  workbook.sheets[0].cells.A1 = { kind: 'text', value: 'Opened' }
  const wasm = new Uint8Array(await readFile('node_modules/@ironcalc/wasm-xlsx/wasm_bg.wasm'))
  const written = processSpreadsheet({ operation: 'write', workbook }, wasm)
  if (written.operation !== 'write') throw new Error(written.message)
  const path = join(workspace, 'reviewed.xlsx')
  await writeFile(path, written.bytes)
  await command('open', { file: 'reviewed.xlsx', editor: 'folio.xlsx' })
  const frame = folio(page)
  await expect(frame.getByRole('gridcell', { name: 'A1 Opened' })).toBeVisible()
  await frame.getByRole('gridcell', { name: /^A1(?: |$)/ }).dblclick()
  const input = frame.getByRole('textbox', { name: 'Edit A1', exact: true })
  await input.fill('Draft value')
  await input.press('Enter')
  await expect(frame.getByText('Unsaved · draft recoverable', { exact: true })).toBeVisible()

  await attemptSave(command)
  expect(await readFile(path)).toEqual(Buffer.from(written.bytes))
  await expect.poll(() => command('activeTabDirty')).toBe(true)
  await expect(frame.getByText(saveQualification, { exact: false }).first()).toBeVisible()
  await expect(frame.getByRole('gridcell', { name: 'A1 Draft value' })).toBeVisible()
})
