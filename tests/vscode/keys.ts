// Keystrokes that differ between macOS and Windows or Linux. On macOS, Home and End scroll instead of moving the caret,
// and Cmd+H hides the application.
const mac = process.platform === 'darwin'

export const keys = {
  lineStart: mac ? 'Meta+ArrowLeft' : 'Home',
  lineEnd: mac ? 'Meta+ArrowRight' : 'End',
  selectLineEnd: mac ? 'Shift+Meta+ArrowRight' : 'Shift+End',
  replace: mac ? 'Meta+Alt+f' : 'Control+h',
}

/** The status of a dirty DOCX or workbook: native Save is qualified only on Windows fixed NTFS drives. */
export const dirtyDraftLabel = process.platform === 'win32' ? 'Unsaved · draft recoverable' : 'Draft only · not saved to file'
