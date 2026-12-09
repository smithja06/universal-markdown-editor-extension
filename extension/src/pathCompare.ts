/**
 * A key for comparing local paths the way the default volume of each platform does. NTFS folds case. APFS and HFS+
 * fold case and Unicode normalization by default, so `Report.xlsx`, `report.xlsx` and an NFD `é` match there. On a
 * case-sensitive volume this can report two different files as the same path, which only makes Folio more cautious.
 */
export function comparablePath(path: string, platform: NodeJS.Platform = process.platform) {
  if (platform === 'win32') return path.toLowerCase()
  if (platform === 'darwin') return path.normalize('NFC').toLowerCase()
  return path
}
