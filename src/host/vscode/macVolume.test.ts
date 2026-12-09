import { describe, expect, it } from 'vitest'
import { macVolumeQualifies, parseDiskutilInfo, syncedMacFolder } from '../../../extension/src/macVolume'

const plist = (entries: Record<string, string | boolean>) => `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
${Object.entries(entries).map(([key, value]) => `\t<key>${key}</key>\n\t${typeof value === 'boolean' ? `<${value}/>` : `<string>${value}</string>`}`).join('\n')}
</dict></plist>`

const dataVolume = { FilesystemType: 'apfs', Internal: true, RemovableMedia: false, RemovableMediaOrExternalDevice: false, Ejectable: false, WritableVolume: true }

describe('macOS volume qualification', () => {
  it('accepts the internal APFS data volume and internal HFS+', () => {
    expect(macVolumeQualifies(parseDiskutilInfo(plist(dataVolume)))).toBe(true)
    expect(macVolumeQualifies(parseDiskutilInfo(plist({ ...dataVolume, FilesystemType: 'hfs' })))).toBe(true)
  })

  it('refuses external, removable, ejectable, read-only and other file systems', () => {
    for (const change of [{ Internal: false }, { RemovableMedia: true }, { RemovableMediaOrExternalDevice: true }, { Ejectable: true },
      { WritableVolume: false }, { FilesystemType: 'msdos' }, { FilesystemType: 'exfat' }, { FilesystemType: 'smbfs' }]) {
      expect(macVolumeQualifies(parseDiskutilInfo(plist({ ...dataVolume, ...change }))), JSON.stringify(change)).toBe(false)
    }
  })

  it('fails closed when diskutil omits a field or reports nothing', () => {
    const { Ejectable: _, ...withoutEjectable } = dataVolume
    expect(macVolumeQualifies(parseDiskutilInfo(plist(withoutEjectable)))).toBe(false)
    expect(macVolumeQualifies(parseDiskutilInfo(''))).toBe(false)
  })

  it('recognizes iCloud Drive and File Provider folders in any case or normalization', () => {
    const home = '/Users/me'
    expect(syncedMacFolder('/Users/me/Library/Mobile Documents/com~apple~CloudDocs/notes', home)).toBe(true)
    expect(syncedMacFolder('/Users/me/Library/CloudStorage/OneDrive-Personal/docs', home)).toBe(true)
    expect(syncedMacFolder('/users/me/library/cloudstorage', home)).toBe(true)
    expect(syncedMacFolder('/Users/me/Library/CloudStorageArchive/docs', home)).toBe(false)
    expect(syncedMacFolder('/Users/me/Documents/project', home)).toBe(false)
  })
})
