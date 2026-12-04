import { compileFormula, unknownFormulaFields } from '../src/runtime/calc'

// Jest names, declared in this module only (no global declarations, so nothing clashes with
// @types/jest or @types/node in the client). ts-jest runs with diagnostics off.
declare const describe: (name: string, fn: () => void) => void
declare const test: (name: string, fn: () => void | Promise<void>) => void
declare const expect: any

describe('calculated fields', () => {
  test('arithmetic over fields', () => {
    const f = compileFormula('{OCCUPIED} / {TOTAL_HOUSING} * 100')
    expect(f.ok).toBe(true)
    expect(f.evaluate({ OCCUPIED: 45, TOTAL_HOUSING: 50 })).toBe(90)
  })

  test('field names match without case, and text numbers count', () => {
    const f = compileFormula('round({acres} * 43560, 0)')
    expect(f.evaluate({ ACRES: '0.25' })).toBe(10890)
  })

  test('empty, missing or zero divisor gives null', () => {
    const f = compileFormula('{A} / {B}')
    expect(f.evaluate({ A: 1, B: 0 })).toBe(null)
    expect(f.evaluate({ A: 1 })).toBe(null)
    expect(f.evaluate({ A: '', B: 2 })).toBe(null)
  })

  test('floating point noise is trimmed', () => {
    expect(compileFormula('0.1 + 0.2').evaluate({})).toBe(0.3)
  })

  test('bad formulas are refused, and nothing runs as code', () => {
    expect(compileFormula('').ok).toBe(false)
    expect(compileFormula('{A} +').ok).toBe(false)
    expect(compileFormula('constructor.constructor("return 1")()').ok).toBe(false)
    expect(compileFormula('alert(1)').ok).toBe(false)
  })

  test('unknown fields are listed', () => {
    const f = compileFormula('{A} + {b} + {C}')
    expect(unknownFormulaFields(f, ['a', 'B'])).toEqual(['C'])
  })
})
