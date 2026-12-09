// Fails unless a Playwright JSON report shows real coverage: nothing failed, nothing was unexpectedly skipped, and the
// platform's required suites ran. Usage: node scripts/ci/check-report.mjs <report.json>
import { readFileSync } from 'node:fs'

const report = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const results = []
const walk = (suite, file) => {
  for (const spec of suite.specs ?? []) for (const test of spec.tests) results.push({ file: spec.file ?? file, title: spec.title, status: test.status })
  for (const child of suite.suites ?? []) walk(child, child.file ?? file)
}
for (const suite of report.suites) walk(suite, suite.file)

const count = status => results.filter(result => result.status === status)
const byFile = file => results.filter(result => result.file.endsWith(file) && result.status !== 'skipped').length
// Skips that are expected on this platform. Anything else that is skipped fails the check.
const allowedSkips = {
  win32: [/^reviewedCopies/, /^release\.screens/],
  darwin: [/^binarySave/, /^release\.screens/],
}[process.platform] ?? []
// Version-gated tests that skip themselves on older VS Code releases, with the reason recorded in the test.
const allowedTitles = [/provider outage/, ...(process.platform === 'win32' ? [] : [/cancelled Save As and writes only the new file/])]
const unexpectedSkips = count('skipped').filter(result => !allowedSkips.some(pattern => pattern.test(result.file.split(/[\\/]/).at(-1))) &&
  !allowedTitles.some(pattern => pattern.test(result.title)))
const required = { win32: ['binarySave.vscode.ts', 'imagePicker.vscode.ts', 'smoke.vscode.ts'], darwin: ['reviewedCopies.vscode.ts', 'imagePicker.vscode.ts', 'smoke.vscode.ts'] }[process.platform] ?? ['smoke.vscode.ts']
const missing = required.filter(file => byFile(file) === 0)

console.log(`Desktop tests: ${count('expected').length} passed, ${count('flaky').length} flaky, ${count('unexpected').length} failed, ${count('skipped').length} skipped, ${results.length} total.`)
for (const file of required) console.log(`  ${file}: ${byFile(file)} ran`)
if (count('unexpected').length) fail(`Failed: ${count('unexpected').map(result => result.title).join('; ')}`)
if (unexpectedSkips.length) fail(`Unexpectedly skipped: ${unexpectedSkips.map(result => `${result.file} › ${result.title}`).join('; ')}`)
if (missing.length) fail(`No tests ran from ${missing.join(', ')}.`)
if (results.length < 50) fail(`Only ${results.length} desktop tests were found.`)

function fail(message) { console.error(message); process.exit(1) }
