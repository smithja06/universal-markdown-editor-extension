// Pure helpers for qualifying macOS volumes. Kept free of `vscode` so unit tests can import them.

export interface DiskutilInfo {
  filesystem?: string
  internal?: boolean
  removable?: boolean
  ejectable?: boolean
  readOnly?: boolean
}

function plistValue(xml: string, key: string): string | boolean | undefined {
  const match = new RegExp(`<key>${key}</key>\\s*(?:<string>([^<]*)</string>|<(true|false)\\s*/>)`).exec(xml)
  if (!match) return
  return match[2] ? match[2] === 'true' : match[1]
}

const flag = (value: string | boolean | undefined) => typeof value === 'boolean' ? value : undefined

/** Reads the fields Folio needs from `diskutil info -plist`. */
export function parseDiskutilInfo(xml: string): DiskutilInfo {
  const filesystem = plistValue(xml, 'FilesystemType')
  return {
    filesystem: typeof filesystem === 'string' ? filesystem.toLowerCase() : undefined,
    internal: flag(plistValue(xml, 'Internal')),
    removable: flag(plistValue(xml, 'RemovableMedia')) || flag(plistValue(xml, 'RemovableMediaOrExternalDevice')),
    ejectable: flag(plistValue(xml, 'Ejectable')),
    readOnly: flag(plistValue(xml, 'WritableVolume')) === false || undefined,
  }
}

/** Internal, fixed, writable APFS or HFS+ only. A missing field fails closed. */
export function macVolumeQualifies(info: DiskutilInfo) {
  return (info.filesystem === 'apfs' || info.filesystem === 'hfs') &&
    info.internal === true && !info.removable && info.ejectable === false && !info.readOnly
}

/** iCloud Drive and File Provider folders (Dropbox, OneDrive, Google Drive …) can hold placeholders that are not on disk. */
export function syncedMacFolder(path: string, home: string) {
  const library = home.replace(/\/$/, '') + '/Library/'
  const folded = path.normalize('NFC').toLowerCase()
  return ['Mobile Documents', 'CloudStorage'].some(folder => {
    const root = (library + folder).normalize('NFC').toLowerCase()
    return folded === root || folded.startsWith(root + '/')
  })
}
