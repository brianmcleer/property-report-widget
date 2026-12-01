/**
 * Calculated field formulas. Pure module: no esri or jimu imports, so the settings panel can
 * use it to check a formula and the runtime can use it to work out the values.
 *
 * A formula is arithmetic over field values, with field names in braces:
 *     {OCCUPIED} / {TOTAL_HOUSING} * 100
 * Supported: numbers, + - * / ^, brackets, unary minus, and the functions
 * round(x, places), abs(x), min(a, b, ...), max(a, b, ...), floor(x), ceil(x), sqrt(x).
 *
 * The formula is parsed into a small tree and walked. Nothing is ever passed to eval or
 * Function, so a formula that arrives through a settings import cannot run code.
 *
 * A result is null (shown as an empty value) when a field is missing, empty or not a number,
 * when something is divided by zero, or when the result is not a finite number.
 */

export interface CompiledFormula {
  /** False when the formula could not be read. */
  ok: boolean
  /** Character position of the problem, from 0, when ok is false. */
  errorAt?: number
  /** Field names used by the formula, as written. */
  fields: string[]
  /** The value for one record, or null. Never throws. */
  evaluate: (row: { [key: string]: any }) => number | null
}

type Node =
  | { k: 'num', v: number }
  | { k: 'field', name: string }
  | { k: 'neg', a: Node }
  | { k: 'bin', op: string, a: Node, b: Node }
  | { k: 'call', fn: string, args: Node[] }

const FUNCTIONS: { [name: string]: { min: number, max: number, run: (a: number[]) => number } } = {
  round: { min: 1, max: 2, run: (a) => { const p = Math.pow(10, Math.max(0, Math.min(10, Math.trunc(a.length > 1 ? a[1] : 0)))); return Math.round(a[0] * p) / p } },
  abs: { min: 1, max: 1, run: (a) => Math.abs(a[0]) },
  floor: { min: 1, max: 1, run: (a) => Math.floor(a[0]) },
  ceil: { min: 1, max: 1, run: (a) => Math.ceil(a[0]) },
  sqrt: { min: 1, max: 1, run: (a) => Math.sqrt(a[0]) },
  min: { min: 1, max: 50, run: (a) => Math.min(...a) },
  max: { min: 1, max: 50, run: (a) => Math.max(...a) }
}

class FormulaError extends Error {
  at: number
  constructor (at: number) { super('formula'); this.at = at }
}

const MAX_LENGTH = 500
const MAX_DEPTH = 40

function parse (src: string): { tree: Node, fields: string[] } {
  let i = 0
  let depth = 0
  const fields: string[] = []

  const skip = (): void => { while (i < src.length && /\s/.test(src[i])) i++ }
  const fail = (): never => { throw new FormulaError(i) }

  const expression = (): Node => {
    let left = term()
    for (;;) {
      skip()
      const c = src[i]
      if (c === '+' || c === '-') { i++; left = { k: 'bin', op: c, a: left, b: term() } } else return left
    }
  }

  const term = (): Node => {
    let left = unary()
    for (;;) {
      skip()
      const c = src[i]
      if (c === '*' || c === '/') { i++; left = { k: 'bin', op: c, a: left, b: unary() } } else return left
    }
  }

  const unary = (): Node => {
    skip()
    if (src[i] === '-') { i++; return { k: 'neg', a: unary() } }
    if (src[i] === '+') { i++; return unary() }
    return power()
  }

  const power = (): Node => {
    const base = primary()
    skip()
    if (src[i] === '^') { i++; return { k: 'bin', op: '^', a: base, b: unary() } }
    return base
  }

  const primary = (): Node => {
    skip()
    if (++depth > MAX_DEPTH) fail()
    try {
      const c = src[i]
      if (c === '(') {
        i++
        const inner = expression()
        skip()
        if (src[i] !== ')') fail()
        i++
        return inner
      }
      if (c === '{') {
        const end = src.indexOf('}', i)
        if (end < 0) fail()
        const name = src.slice(i + 1, end).trim()
        if (!name || /[{}]/.test(name)) fail()
        i = end + 1
        if (fields.indexOf(name) < 0) fields.push(name)
        return { k: 'field', name }
      }
      const num = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(src.slice(i))
      if (num) {
        i += num[0].length
        return { k: 'num', v: Number(num[0]) }
      }
      const ident = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))
      if (ident) {
        const fn = ident[0].toLowerCase()
        const def = FUNCTIONS[fn]
        if (!def) fail()
        i += ident[0].length
        skip()
        if (src[i] !== '(') fail()
        i++
        const args: Node[] = []
        skip()
        if (src[i] !== ')') {
          for (;;) {
            args.push(expression())
            skip()
            if (src[i] === ',') { i++; continue }
            break
          }
        }
        skip()
        if (src[i] !== ')') fail()
        i++
        if (args.length < def.min || args.length > def.max) fail()
        return { k: 'call', fn, args }
      }
      return fail()
    } finally { depth-- }
  }

  const tree = expression()
  skip()
  if (i < src.length) fail()
  return { tree, fields }
}

/** A value counts as a number only when the whole of it is one. */
function toNumber (v: any): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null
  if (typeof v !== 'string') return null
  const s = v.trim()
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null
  const n = Number(s)
  return isFinite(n) ? n : null
}

/**
 * Reads a formula once and returns a function that works it out per record.
 * Field names match without case, since services differ in how they spell them.
 */
export function compileFormula (formula: string): CompiledFormula {
  const src = String(formula ?? '')
  const bad = (at: number): CompiledFormula => ({ ok: false, errorAt: at, fields: [], evaluate: () => null })
  if (!src.trim()) return bad(0)
  if (src.length > MAX_LENGTH) return bad(MAX_LENGTH)

  let parsed: { tree: Node, fields: string[] }
  try {
    parsed = parse(src)
  } catch (e) {
    return bad(e instanceof FormulaError ? e.at : 0)
  }

  // Formula name -> the key the record really uses, found once and remembered
  const keyFor: { [name: string]: string | null } = {}
  const read = (row: { [key: string]: any }, name: string): number | null => {
    if (Object.prototype.hasOwnProperty.call(row, name)) return toNumber(row[name])
    let key = keyFor[name]
    if (key === undefined || (key !== null && !Object.prototype.hasOwnProperty.call(row, key))) {
      const lower = name.toLowerCase()
      key = null
      for (const k of Object.keys(row)) { if (k.toLowerCase() === lower) { key = k; break } }
      keyFor[name] = key
    }
    return key === null ? null : toNumber(row[key])
  }

  const walk = (n: Node, row: { [key: string]: any }): number | null => {
    switch (n.k) {
      case 'num': return n.v
      case 'field': return read(row, n.name)
      case 'neg': { const a = walk(n.a, row); return a === null ? null : -a }
      case 'bin': {
        const a = walk(n.a, row)
        if (a === null) return null
        const b = walk(n.b, row)
        if (b === null) return null
        let r: number
        if (n.op === '+') r = a + b
        else if (n.op === '-') r = a - b
        else if (n.op === '*') r = a * b
        else if (n.op === '/') { if (b === 0) return null; r = a / b } else r = Math.pow(a, b)
        return isFinite(r) ? r : null
      }
      case 'call': {
        const args: number[] = []
        for (const arg of n.args) {
          const v = walk(arg, row)
          if (v === null) return null
          args.push(v)
        }
        const r = FUNCTIONS[n.fn].run(args)
        return isFinite(r) ? r : null
      }
    }
  }

  return {
    ok: true,
    fields: parsed.fields,
    evaluate: (row: { [key: string]: any }): number | null => {
      try {
        if (!row) return null
        const r = walk(parsed.tree, row)
        if (r === null) return null
        // Trim binary floating point noise (0.1 + 0.2) without losing real precision
        const clean = Math.round(r * 1e10) / 1e10
        return isFinite(clean) ? clean : r
      } catch (e) { return null }
    }
  }
}

/** Field names in a formula that are not in the given list, matched without case. */
export function unknownFormulaFields (compiled: CompiledFormula, knownNames: string[]): string[] {
  const known: { [name: string]: boolean } = {}
  knownNames.forEach((n: string) => { known[String(n).toLowerCase()] = true })
  return compiled.fields.filter((f: string) => !known[f.toLowerCase()])
}
