// Waits until the Visual Studio Marketplace lists a version of Folio as validated and public, so it can be installed
// by ID. Usage: node scripts/ci/wait-for-marketplace.mjs <version> [timeout minutes, default 75]
const [version, minutes = '75'] = process.argv.slice(2)
if (!version) throw new Error('Pass the version to wait for.')
const id = 'smithja06.folio-universal-editor'
const deadline = Date.now() + Number(minutes) * 60_000

async function status() {
  const response = await fetch('https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json;api-version=7.2-preview.1' },
    // 914 includes versions, files, statistics and flags. filterType 7 is the extension ID.
    body: JSON.stringify({ filters: [{ criteria: [{ filterType: 7, value: id }] }], flags: 914 }),
  })
  if (!response.ok) return `HTTP ${response.status}`
  const extension = (await response.json()).results?.[0]?.extensions?.[0]
  const entry = extension?.versions?.find(item => item.version === version)
  if (!entry) return 'not listed'
  return `${entry.flags}; extension ${extension.flags}`
}

for (;;) {
  const current = await status().catch(error => `error ${error.message}`)
  console.log(`${new Date().toISOString()} ${id}@${version}: ${current}`)
  if (/validated/.test(current) && /public/.test(current)) break
  if (Date.now() > deadline) { console.error('The Marketplace did not serve this version in time.'); process.exit(1) }
  await new Promise(resolve => setTimeout(resolve, 30_000))
}
