import { expect, test, type Page } from '@playwright/test'

const visual = (page: Page) => page.getByRole('textbox', { name: 'Visual document editor' })
const misspelled = (page: Page) => page.locator('.folio-misspelled')

async function open(page: Page, name: string, text: string) {
  await page.locator('input[type=file]').first().setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(visual(page)).toContainText('Welcome to Folio')
})

test('underlines prose misspellings but never code, links, URLs or paths', async ({ page }) => {
  await open(page, 'checked.md', '# Spelling\n\nA sentance with `codde`, [linkk](https://exampel.com), https://exampel.org and ./src/mian.ts.\n\n```\nbadd code\n```\n')
  await expect(visual(page)).toContainText('A sentance with')
  await expect(misspelled(page)).toHaveText(['sentance'])
  expect(await visual(page).getAttribute('spellcheck')).toBe('false')
})

test('the spelling menu replaces a word, adds a word to the dictionary and turns checking off', async ({ page }) => {
  await open(page, 'menu.md', '# Menu\n\nThe sentance mentions Zorbly twice: Zorbly.\n')
  await expect(misspelled(page)).toHaveText(['sentance', 'Zorbly', 'Zorbly'])

  // Right-click offers suggestions, and choosing one replaces only that word.
  await misspelled(page).first().click({ button: 'right' })
  const menu = page.getByRole('menu', { name: 'Spelling: sentance' })
  await expect(menu.getByRole('menuitem', { name: 'sentence', exact: true })).toBeFocused()
  await menu.getByRole('menuitem', { name: 'sentence', exact: true }).click()
  await expect(menu).toBeHidden()
  await expect(visual(page)).toContainText('The sentence mentions Zorbly')
  await expect(misspelled(page)).toHaveText(['Zorbly', 'Zorbly'])

  // The keyboard reaches the same menu: F7 moves to the next issue and opens it.
  await visual(page).getByText('The sentence').click()
  await page.keyboard.press('F7')
  const zorbly = page.getByRole('menu', { name: 'Spelling: Zorbly' })
  await expect(zorbly.getByRole('menuitem').first()).toBeFocused()
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(zorbly.getByRole('menuitem', { name: 'Add “Zorbly” to dictionary' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(misspelled(page)).toHaveCount(0)
  await expect(visual(page)).toBeFocused()

  // Added words persist.
  await page.reload()
  await open(page, 'again.md', '# Again\n\nZorbly and a sentance.\n')
  await expect(misspelled(page)).toHaveText(['sentance'])

  // Shift+F10 on a flagged word opens the menu, and Escape closes it.
  await visual(page).getByText('sentance').click()
  await page.keyboard.press('Shift+F10')
  await expect(page.getByRole('menu', { name: 'Spelling: sentance' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)

  await misspelled(page).first().click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Turn off spell check' }).click()
  await expect(misspelled(page)).toHaveCount(0)
})

test('plain text is checked and Ignore lasts for the session', async ({ page }) => {
  await open(page, 'notes.txt', 'helo world\nsecond line with wrld\n')
  const editor = page.getByRole('textbox', { name: 'Plain text editor' })
  await expect(editor).toContainText('helo world')
  await expect(misspelled(page)).toHaveText(['helo', 'wrld'])
  await misspelled(page).first().click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Ignore “helo”' }).click()
  await expect(misspelled(page)).toHaveText(['wrld'])
  await page.getByRole('menuitem').first().waitFor({ state: 'detached' })
  await misspelled(page).first().click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'world', exact: true }).click()
  await expect(editor).toContainText('second line with world')
  await expect(misspelled(page)).toHaveCount(0)
})
