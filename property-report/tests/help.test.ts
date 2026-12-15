import { buildHelpSections } from '../src/runtime/helpSections'
import messages from '../src/runtime/translations/default'

// Jest names, declared in this module only (no global declarations, so nothing clashes with
// @types/jest or @types/node in the client). ts-jest runs with diagnostics off.
declare const describe: (name: string, fn: () => void) => void
declare const test: (name: string, fn: () => void | Promise<void>) => void
declare const expect: any

const allOff: any = {
  mapConnected: false, currentLocation: false, recentSearches: false, tables: false, charts: false,
  nearby: false, relatedTables: false, separatePane: false, coordinates: false, rowHighlight: false,
  rowZoom: false, showAllOnMap: false, propertyPreview: false, csvExport: false, permalink: false,
  comparison: false, selectionReports: false, pdfExport: false, clearButton: false, calculations: false, headerButtons: false
}
const allOn: any = Object.keys(allOff).reduce((o: any, k: string) => { o[k] = true; return o }, {})

const ids = (features: any): string[] => {
  const used: string[] = []
  buildHelpSections((id: string) => { used.push(id); return id }, features)
  return used
}

describe('help guide', () => {
  test('every help text it asks for exists in the translations', () => {
    const missing = ids(allOn).filter((id: string) => !(id in (messages as any)))
    expect(missing).toEqual([])
  })

  test('features that are off are not described', () => {
    const off = ids(allOff)
    expect(off).not.toContain('helpFindSelection')
    expect(off).not.toContain('helpFindMapClick')
    expect(ids({ ...allOff, selectionReports: true })).toContain('helpFindSelection')
  })

  test('a widget with no PDF button and no clear button is not told about them', () => {
    const off = ids(allOff)
    expect(off).not.toContain('helpExportPdf')
    expect(off).not.toContain('helpTroublePdf')
    expect(off).not.toContain('helpTips3')
    expect(off).not.toContain('helpFindClear')
    expect(off).toContain('helpFindClearSearch')
    expect(off).not.toContain('helpExportTitle') // nothing to export or share: the whole section is left out
    const on = ids(allOn)
    expect(on).toContain('helpExportPdf')
    expect(on).toContain('helpFindClear')
    expect(on).toContain('helpReadSummary')
    expect(on).toContain('helpExportButtons')
  })
})
