import { describe, expect, it } from 'vitest'
import { comparablePath } from '../../../extension/src/pathCompare'

describe('comparablePath', () => {
  it('folds case on Windows without changing the key 1.0.0 used for save journals', () => {
    expect(comparablePath('C:\\Docs\\Report.XLSX', 'win32')).toBe('c:\\docs\\report.xlsx')
    expect(comparablePath('C:\\Docs\\Caf\u00e9.docx', 'win32')).toBe('c:\\docs\\caf\u00e9.docx')
  })

  it('folds case and Unicode normalization on macOS', () => {
    const composed = '/Users/me/Caf\u00e9.xlsx'
    const decomposed = '/Users/me/Cafe\u0301.xlsx'
    expect(comparablePath(composed, 'darwin')).toBe(comparablePath(decomposed, 'darwin'))
    expect(comparablePath('/Users/me/Budget.xlsx', 'darwin')).toBe(comparablePath('/users/ME/budget.XLSX', 'darwin'))
  })

  it('keeps Linux paths exact', () => {
    expect(comparablePath('/home/me/Budget.xlsx', 'linux')).not.toBe(comparablePath('/home/me/budget.xlsx', 'linux'))
  })
})

describe('saveQualificationFor', () => {
  it('explains unavailable in-place Save in each platform’s terms', async () => {
    const { saveQualificationFor } = await import('../../../extension/src/saveQualification')
    expect(saveQualificationFor('darwin')).toMatch(/^On macOS, Folio does not replace DOCX, XLSX or CSV grid files in place yet\.$/)
    expect(saveQualificationFor('win32')).toContain('fixed NTFS drives in Windows')
    expect(saveQualificationFor('linux')).toContain('Folio saves copies')
  })
})
