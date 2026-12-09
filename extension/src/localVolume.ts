import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import * as vscode from 'vscode'
import { macVolumeQualifies, parseDiskutilInfo, syncedMacFolder } from './macVolume'

const run = promisify(execFile)
const volumes = new Map<string, Promise<boolean>>()

/** Drive letter for a local Windows `file:` URI in a local extension host, otherwise undefined. */
export function localWindowsDrive(uri: vscode.Uri) {
  const drive = /^\/([a-z]:)\//i.exec(uri.path)?.[1]
  if (process.platform !== 'win32' || vscode.env.remoteName || uri.scheme !== 'file' || uri.authority || !drive) return
  return drive.toUpperCase()
}

/** Whether the drive is a fixed (DriveType 3) NTFS volume. Node statfs does not expose the Windows filesystem type. */
export function isFixedNtfs(drive: string) {
  let result = volumes.get(drive)
  if (!result) {
    const systemRoot = process.env.SystemRoot
    result = !systemRoot ? Promise.resolve(false) : run(join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), [
      '-NoProfile', '-NonInteractive', '-Command',
      `(Get-CimInstance -Query "SELECT DeviceID FROM Win32_LogicalDisk WHERE DeviceID='${drive}' AND DriveType=3 AND FileSystem='NTFS'" -ErrorAction Stop).DeviceID`,
    ], { windowsHide: true, timeout: 5000 }).then(({ stdout }) => stdout.trim().toUpperCase() === drive, () => false)
    volumes.set(drive, result)
    // A failed or negative probe is retried later because volumes can be mounted or reformatted.
    void result.then(ok => { if (!ok) volumes.delete(drive) })
  }
  return result
}

export async function onQualifiedVolume(uri: vscode.Uri) {
  const drive = localWindowsDrive(uri)
  return !!drive && await isFixedNtfs(drive)
}

const macVolumes = new Map<string, Promise<boolean>>()

/** Mount point of a local path, from `df -P`. The last column can contain spaces. */
async function mountPoint(path: string) {
  const { stdout } = await run('/bin/df', ['-P', path], { timeout: 5000 })
  const mount = /\d+%\s+(\/.*)$/.exec(stdout.trim().split('\n').at(-1) ?? '')?.[1]
  if (!mount) throw new Error('df did not report a mount point.')
  return mount
}

/**
 * Whether a local macOS folder is on an internal, fixed APFS or HFS+ volume, outside iCloud Drive and File Provider
 * folders. Network shares, disk images, removable and external drives, and anything diskutil cannot describe fail.
 */
export async function onQualifiedMacVolume(uri: vscode.Uri) {
  if (process.platform !== 'darwin' || vscode.env.remoteName || uri.scheme !== 'file' || uri.authority) return false
  const path = uri.fsPath
  if (syncedMacFolder(path, homedir())) return false
  try {
    const mount = await mountPoint(path)
    let result = macVolumes.get(mount)
    if (!result) {
      result = run('/usr/sbin/diskutil', ['info', '-plist', mount], { timeout: 5000 })
        .then(({ stdout }) => macVolumeQualifies(parseDiskutilInfo(stdout)), () => false)
      macVolumes.set(mount, result)
      void result.then(ok => { if (!ok) macVolumes.delete(mount) })
    }
    return await result
  } catch { return false }
}
