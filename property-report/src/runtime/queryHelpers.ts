/**
 * Pure helpers for building queries and measuring distances. No esri or jimu imports, so the
 * runtime, the settings panel and the Jest tests can all use them.
 */

// ---- SQL values. Field names come from the widget settings; values can come from anyone. ----

/** A plain field name (letters, digits, underscore, one optional table prefix). Anything else is refused. */
export const isPlainFieldName = (name: any): boolean =>
  typeof name === 'string' && /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/.test(name)

/** A literal for a where clause: finite numbers as numbers, everything else quoted with quotes doubled. */
export const sqlLiteral = (value: any): string =>
  (typeof value === 'number' && isFinite(value)) ? String(value) : `'${String(value).replace(/'/g, "''")}'`

/** Text for a LIKE pattern: quotes doubled, and %, _ and the escape character taken literally. Use with ESCAPE '\'. */
export const likeText = (text: string): string =>
  String(text).replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_').replace(/'/g, "''")

/** Joins two where clauses with AND, leaving out an empty or always-true one. */
export const andWhere = (a?: string | null, b?: string | null): string | null => {
  const clean = (w?: string | null): string => (w && w.trim() && w.trim() !== '1=1') ? w.trim() : ''
  const x = clean(a)
  const y = clean(b)
  if (x && y) return `(${x}) AND (${y})`
  return x || y || null
}

/**
 * Where clause for a type-ahead search: each configured field contains the typed text, case
 * insensitive, with % and _ taken literally. Kept inside the layer's own definition expression
 * when createQuery() returned one. Null when no configured field name is usable.
 */
export const searchWhere = (fields: string[], text: string, baseWhere?: string | null): string | null => {
  const usable = (fields || []).filter(isPlainFieldName)
  if (usable.length === 0) return null
  const pattern = likeText(String(text).toUpperCase())
  const clause = usable.map((f: string) => `UPPER(${f}) LIKE '%${pattern}%' ESCAPE '\\'`).join(' OR ')
  return andWhere(baseWhere, clause)
}

// ---- Numbers ----

/** A value is a number only when the whole of it is one. parseFloat('10026 01001') is 10026, which cut parcel numbers short. */
export const toStrictNumber = (val: any): number => {
  if (typeof val === 'number') return val
  if (typeof val !== 'string') return NaN
  const s = val.trim()
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN
}

/** Great-circle distance in metres between two [longitude, latitude] pairs. */
export const haversineMeters = (a: [number, number], b: [number, number]): number => {
  const R = 6371008.8
  const rad = Math.PI / 180
  const dLat = (b[1] - a[1]) * rad
  const dLon = (b[0] - a[0]) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

// ---- Services ----

/** A service layer URL without query string or trailing slash, lower case, for comparing two URLs. */
export const normalizeServiceUrl = (url?: string | null): string =>
  String(url || '').split('?')[0].replace(/\/+$/, '').toLowerCase()

/** The full layer URL of a map layer: its url, plus its layer id when the url stops at the service. */
export const layerServiceUrl = (url?: string | null, layerId?: number | string | null): string => {
  const u = normalizeServiceUrl(url)
  if (!u) return ''
  if (/\/(featureserver|mapserver)\/\d+$/.test(u)) return u
  if (/\/(featureserver|mapserver)$/.test(u) && layerId !== undefined && layerId !== null && String(layerId) !== '') return `${u}/${layerId}`
  return u
}

/**
 * The definition expression a map gives to the layer at `url`, or null. `layers` is a flat list of
 * the map's layers, each { url, layerId, definitionExpression, sublayers? } as read from the view.
 */
export const findLayerFilter = (url: string | null | undefined, layers: any[]): string | null => {
  const target = normalizeServiceUrl(url)
  if (!target) return null
  for (const layer of layers || []) {
    if (!layer) continue
    if (layerServiceUrl(layer.url, layer.layerId) === target) {
      const expr = typeof layer.definitionExpression === 'string' ? layer.definitionExpression.trim() : ''
      return expr || null
    }
  }
  return null
}
