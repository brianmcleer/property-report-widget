import { resolveAggregateToken, aggregate, evaluateReportCalculation, aggregateToken } from '../src/runtime/reportCalc'

// Jest names, declared in this module only (no global declarations, so nothing clashes with
// @types/jest or @types/node in the client). ts-jest runs with diagnostics off.
declare const describe: (name: string, fn: () => void) => void
declare const test: (name: string, fn: () => void | Promise<void>) => void
declare const expect: any

const d2026 = {
  title: 'Parcel Digest 2026',
  sectionTitle: 'Digest',
  fields: [{ name: 'PIN', alias: 'Parcel' }, { name: 'TOTAL_VALUE', alias: 'Total Value' }, { name: 'calc_1', alias: 'Value per acre' }],
  features: [
    { PIN: '10026 01001', TOTAL_VALUE: 100000, calc_1: 50 },
    { PIN: '10026 01002', TOTAL_VALUE: '250000', calc_1: 70 },
    { PIN: '10026 01003', TOTAL_VALUE: null, calc_1: null }
  ]
}
const d2022 = {
  title: 'Parcel Digest 2022',
  sectionTitle: 'Digest',
  fields: [{ name: 'PIN' }, { name: 'TOTAL_VALUE' }],
  features: [{ PIN: '10026 01001', total_value: 80000 }, { PIN: '10026 01002', total_value: 200000 }]
}
const layers = [d2026, d2022]

describe('names in a report calculation', () => {
  test('function, layer and field are found without case', () => {
    const r: any = resolveAggregateToken('SUM: parcel digest 2026 . total_value', layers)
    expect(r.fn).toBe('sum')
    expect(r.layer).toBe(d2026)
    expect(r.field).toBe('TOTAL_VALUE')
  })

  test('a field can be named by its alias (calculated fields)', () => {
    const r: any = resolveAggregateToken('avg:Parcel Digest 2026.Value per acre', layers)
    expect(r.field).toBe('calc_1')
  })

  test('count needs no field; the others do', () => {
    expect((resolveAggregateToken('count:Parcel Digest 2022', layers) as any).field).toBe(null)
    expect(resolveAggregateToken('sum:Parcel Digest 2022', layers)).toEqual({ problem: 'field' })
  })

  test('unknown function, layer or field is reported', () => {
    expect(resolveAggregateToken('TOTAL_VALUE', layers)).toEqual({ problem: 'syntax' })
    expect(resolveAggregateToken('median:Parcel Digest 2026.TOTAL_VALUE', layers)).toEqual({ problem: 'function' })
    expect(resolveAggregateToken('sum:Parcel Digest 1999.TOTAL_VALUE', layers)).toEqual({ problem: 'layer' })
    expect(resolveAggregateToken('sum:Parcel Digest 2026.NOPE', layers)).toEqual({ problem: 'field' })
  })

  test('titles with dots, and two layers with one title', () => {
    const a = { title: 'Zoning v2.1', sectionTitle: 'Land / Use', fields: [{ name: 'ACRES' }], features: [{ ACRES: 2 }] }
    const b = { title: 'Zoning v2.1', sectionTitle: 'History', fields: [{ name: 'ACRES' }], features: [{ ACRES: 5 }] }
    expect((resolveAggregateToken('sum:Zoning v2.1.ACRES', [a, b]) as any).layer).toBe(a)
    expect((resolveAggregateToken('sum:History/Zoning v2.1.ACRES', [a, b]) as any).layer).toBe(b)
    expect(aggregateToken('sum', b, 'ACRES', [a, b])).toBe('{sum:History/Zoning v2.1.ACRES}')
    expect(aggregateToken('count', d2026, null, layers)).toBe('{count:Parcel Digest 2026}')
    expect((resolveAggregateToken('sum:Land/Use/Zoning v2.1.ACRES', [a, b]) as any).layer).toBe(a)
  })
})

describe('totals over a layer', () => {
  test('sum, avg, min, max skip empty and text values', () => {
    expect(aggregate('sum', d2026.features, 'TOTAL_VALUE')).toBe(350000)
    expect(aggregate('avg', d2026.features, 'TOTAL_VALUE')).toBe(175000)
    expect(aggregate('min', d2026.features, 'TOTAL_VALUE')).toBe(100000)
    expect(aggregate('max', d2026.features, 'TOTAL_VALUE')).toBe(250000)
    expect(aggregate('sum', d2026.features, 'PIN')).toBe(null) // parcel numbers are not numbers
  })

  test('count and first', () => {
    expect(aggregate('count', d2026.features, null)).toBe(3)
    expect(aggregate('count', d2026.features, 'TOTAL_VALUE')).toBe(2)
    expect(aggregate('first', d2026.features, 'TOTAL_VALUE')).toBe(100000)
  })

  test('field names match the record without case', () => {
    expect(aggregate('sum', d2022.features, 'TOTAL_VALUE')).toBe(280000)
  })

  test('no records: sum and count are 0, the rest are empty; not loaded is empty', () => {
    expect(aggregate('sum', [], 'TOTAL_VALUE')).toBe(0)
    expect(aggregate('count', [], null)).toBe(0)
    expect(aggregate('avg', [], 'TOTAL_VALUE')).toBe(null)
    expect(aggregate('sum', null, 'TOTAL_VALUE')).toBe(null)
  })
})

describe('report calculations', () => {
  test('change and percent change between two years', () => {
    const change = evaluateReportCalculation('{sum:Parcel Digest 2026.TOTAL_VALUE} - {sum:Parcel Digest 2022.TOTAL_VALUE}', layers)
    expect(change.ok).toBe(true)
    expect(change.problems).toEqual([])
    expect(change.value).toBe(70000)
    const pct = evaluateReportCalculation('({sum:Parcel Digest 2026.TOTAL_VALUE} - {sum:Parcel Digest 2022.TOTAL_VALUE}) / {sum:Parcel Digest 2022.TOTAL_VALUE} * 100', layers)
    expect(pct.value).toBe(25)
  })

  test('a layer that has not loaded gives an empty value and says so', () => {
    const r = evaluateReportCalculation('{sum:Parcel Digest 2026.TOTAL_VALUE} - {sum:Later.TOTAL_VALUE}', [d2026, { title: 'Later', fields: [{ name: 'TOTAL_VALUE' }], features: null }])
    expect(r.value).toBe(null)
    expect(r.pending).toBe(true)
    expect(r.problems).toEqual([])
  })

  test('dividing by a layer with no records is empty, not an error', () => {
    const r = evaluateReportCalculation('{sum:Parcel Digest 2026.TOTAL_VALUE} / {sum:Empty.TOTAL_VALUE}', [d2026, { title: 'Empty', fields: [{ name: 'TOTAL_VALUE' }], features: [] }])
    expect(r.ok).toBe(true)
    expect(r.value).toBe(null)
  })

  test('bad formulas and unknown names are reported, never thrown', () => {
    expect(evaluateReportCalculation('{sum:Parcel Digest 2026.TOTAL_VALUE} +', layers).ok).toBe(false)
    const r = evaluateReportCalculation('{sum:Nope.X} + 1', layers)
    expect(r.ok).toBe(true)
    expect(r.value).toBe(null)
    expect(r.problems).toEqual([{ token: 'sum:Nope.X', problem: 'layer' }])
  })
})
