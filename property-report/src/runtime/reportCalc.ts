/**
 * Report calculations: one number worked out from the report's layers, such as the change in
 * total value between two years. Pure module (no esri or jimu imports), shared by the runtime,
 * the settings panel and the Jest tests.
 *
 * A calculation is a formula (see calc.ts) whose names in braces are totals over a layer:
 *     {sum:Parcel Digest 2026.TOTAL_VALUE} - {sum:Parcel Digest 2022.TOTAL_VALUE}
 * The part before the colon is the function: sum, avg, min, max, count or first.
 * The part after it is the layer title, a dot, and the field name or alias.
 *     {count:Parcel Digest 2026}            how many records the layer returned
 *     {count:Parcel Digest 2026.OWNER}      how many of them have a value in OWNER
 * When two layers share a title, write the section in front: {sum:Values/Parcels.TOTAL}.
 */
import { compileFormula } from './calc'
import { toStrictNumber } from './queryHelpers'

export const AGGREGATE_FUNCTIONS = ['sum', 'avg', 'min', 'max', 'count', 'first']
export type AggregateFn = 'sum' | 'avg' | 'min' | 'max' | 'count' | 'first'

export interface CalcLayer {
  title: string
  sectionTitle?: string
  /** The layer's configured fields. Empty when the layer shows every field. */
  fields?: Array<{ name: string, alias?: string }>
  /** The records the layer returned. Not an array while the layer is still loading. */
  features?: any[] | null
}

export type TokenProblem = 'syntax' | 'function' | 'layer' | 'field'

export interface ResolvedToken {
  fn: AggregateFn
  layer: CalcLayer
  /** The field's real name, or null for a plain record count. */
  field: string | null
}

export interface ReportCalcResult {
  /** False when the formula itself cannot be read. */
  ok: boolean
  errorAt?: number
  /** The answer, or null (shown as an empty value). */
  value: number | null
  /** Names in the formula that do not match a function, layer or field. */
  problems: Array<{ token: string, problem: TokenProblem }>
  /** True while a layer the formula uses has not loaded yet. */
  pending: boolean
}

/** A title as written, without braces, with spaces tidied (also around a slash). */
const norm = (s: any): string => String(s ?? '').replace(/[{}]/g, '').replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim()
const clean = (s: any): string => norm(s).toLowerCase()

/** Works out which function, layer and field a name such as "sum:Parcels.VALUE" means. */
export function resolveAggregateToken (token: string, layers: CalcLayer[]): ResolvedToken | { problem: TokenProblem } {
  const m = /^\s*([A-Za-z]+)\s*:([\s\S]*)$/.exec(String(token ?? ''))
  if (!m) return { problem: 'syntax' }
  const fn = m[1].toLowerCase()
  if (AGGREGATE_FUNCTIONS.indexOf(fn) < 0) return { problem: 'function' }
  const rest = norm(m[2])
  const restLower = rest.toLowerCase()
  if (!rest) return { problem: 'layer' }

  // The longest layer name that the text starts with wins, so titles and fields may contain dots
  let best: { layer: CalcLayer, keyLength: number } | null = null
  for (const layer of layers || []) {
    if (!layer) continue
    const title = clean(layer.title)
    if (!title) continue
    const keys = layer.sectionTitle ? [`${clean(layer.sectionTitle)}/${title}`, title] : [title]
    for (const key of keys) {
      if (!restLower.startsWith(key)) continue
      const after = restLower.slice(key.length)
      if (after !== '' && !/^\s*\./.test(after)) continue
      if (!best || key.length > best.keyLength) best = { layer, keyLength: key.length }
    }
  }
  if (!best) return { problem: 'layer' }

  const fieldRef = rest.slice(best.keyLength).replace(/^\s*\./, '').trim()
  if (!fieldRef) return fn === 'count' ? { fn: 'count', layer: best.layer, field: null } : { problem: 'field' }

  const wanted = fieldRef.toLowerCase()
  const fields = best.layer.fields || []
  const byName = fields.find(f => String(f.name).toLowerCase() === wanted)
  const byAlias = byName ? undefined : fields.find(f => clean(f.alias) === clean(fieldRef))
  let field: string | null = byName ? byName.name : (byAlias ? byAlias.name : null)
  if (!field) {
    const sample = Array.isArray(best.layer.features) ? best.layer.features[0] : null
    const key = sample ? Object.keys(sample).find(k => k.toLowerCase() === wanted) : undefined
    if (key) field = key
    else if (fields.length === 0) field = fieldRef // nothing configured to check against
  }
  if (!field) return { problem: 'field' }
  return { fn: fn as AggregateFn, layer: best.layer, field }
}

/** One function over one field of a layer's records. Null when there is nothing to work with. */
export function aggregate (fn: AggregateFn, features: any[] | null | undefined, field: string | null): number | null {
  if (!Array.isArray(features)) return null
  if (field === null) return fn === 'count' ? features.length : null

  const lower = field.toLowerCase()
  let key: string | undefined
  const read = (row: any): any => {
    if (!row) return undefined
    if (Object.prototype.hasOwnProperty.call(row, field)) return row[field]
    if (key === undefined || !Object.prototype.hasOwnProperty.call(row, key)) key = Object.keys(row).find(k => k.toLowerCase() === lower)
    return key === undefined ? undefined : row[key]
  }

  if (fn === 'count') return features.filter(f => { const v = read(f); return v !== null && v !== undefined && v !== '' }).length
  if (fn === 'first') {
    if (features.length === 0) return null
    const n = toStrictNumber(read(features[0]))
    return isFinite(n) ? n : null
  }

  const numbers: number[] = []
  features.forEach(f => { const n = toStrictNumber(read(f)); if (isFinite(n)) numbers.push(n) })
  if (fn === 'sum' && features.length === 0) return 0
  if (numbers.length === 0) return null
  if (fn === 'sum') return numbers.reduce((a, b) => a + b, 0)
  if (fn === 'avg') return numbers.reduce((a, b) => a + b, 0) / numbers.length
  if (fn === 'min') return Math.min(...numbers)
  return Math.max(...numbers)
}

/** Works out one report calculation against the layers loaded so far. Never throws. */
export function evaluateReportCalculation (formula: string, layers: CalcLayer[]): ReportCalcResult {
  const compiled = compileFormula(formula)
  if (!compiled.ok) return { ok: false, errorAt: compiled.errorAt, value: null, problems: [], pending: false }

  const problems: Array<{ token: string, problem: TokenProblem }> = []
  const row: { [token: string]: number | null } = {}
  let pending = false
  compiled.fields.forEach((token: string) => {
    const resolved = resolveAggregateToken(token, layers)
    if ('problem' in resolved) {
      problems.push({ token, problem: resolved.problem })
      row[token] = null
      return
    }
    if (!Array.isArray(resolved.layer.features)) pending = true
    row[token] = aggregate(resolved.fn, resolved.layer.features, resolved.field)
  })
  return { ok: true, value: problems.length > 0 ? null : compiled.evaluate(row), problems, pending }
}

/** The text to put in a formula for a function, layer and field, such as {sum:Parcels.VALUE}. */
export function aggregateToken (fn: string, layer: CalcLayer, fieldRef: string | null, layers: CalcLayer[]): string {
  const title = String(layer.title ?? '').replace(/[{}]/g, '').trim()
  const sameTitle = (layers || []).filter(l => clean(l.title) === clean(title)).length > 1
  const section = String(layer.sectionTitle ?? '').replace(/[{}]/g, '').trim()
  const layerRef = sameTitle && section ? `${section}/${title}` : title
  const field = String(fieldRef ?? '').replace(/[{}]/g, '').trim()
  return field ? `{${fn}:${layerRef}.${field}}` : `{${fn}:${layerRef}}`
}
