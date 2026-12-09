/** Why in-place Save is unavailable, in terms that fit the user's platform. Free of `vscode` so tests can import it. */
export function saveQualificationFor(platform: NodeJS.Platform = process.platform) {
  if (platform === 'darwin') return 'On macOS, Folio does not replace DOCX, XLSX or CSV grid files in place yet.'
  if (platform === 'win32') return 'Native Save writes in place only for local files on fixed NTFS drives in Windows.'
  return 'Native Save writes in place only for local files on fixed NTFS drives in Windows. On this platform, Folio saves copies.'
}
