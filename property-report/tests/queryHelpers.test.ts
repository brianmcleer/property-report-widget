import { isPlainFieldName, sqlLiteral, likeText, andWhere, searchWhere, toStrictNumber, haversineMeters, normalizeServiceUrl, layerServiceUrl, findLayerFilter } from '../src/runtime/queryHelpers'

// Jest names, declared in this module only (no global declarations, so nothing clashes with
// @types/jest or @types/node in the client). ts-jest runs with diagnostics off.
declare const describe: (name: string, fn: () => void) => void
declare const test: (name: string, fn: () => void | Promise<void>) => void
declare const expect: any

describe('SQL values', () => {
  test('field names must be plain', () => {
    expect(isPlainFieldName('PARCEL_NUM')).toBe(true)
    expect(isPlainFieldName('dbo.PARCELS')).toBe(true)
    expect(isPlainFieldName("PIN' OR 1=1 --")).toBe(false)
    expect(isPlainFieldName('A B')).toBe(false)
    expect(isPlainFieldName(null)).toBe(false)
  })

  test('literals quote text and double quotes', () => {
    expect(sqlLiteral(12)).toBe('12')
    expect(sqlLiteral("O'Brien")).toBe("'O''Brien'")
    expect(sqlLiteral('2945-01-001')).toBe("'2945-01-001'")
    expect(sqlLiteral(NaN)).toBe("'NaN'")
  })

  test('LIKE text takes % and _ literally', () => {
    expect(likeText('50%_off')).toBe('50\\%\\_off')
    expect(likeText("it's")).toBe("it''s")
    expect(likeText('a\\b')).toBe('a\\\\b')
  })

  test('andWhere drops empty and always-true clauses', () => {
    expect(andWhere('A = 1', 'B = 2')).toBe('(A = 1) AND (B = 2)')
    expect(andWhere('1=1', 'B = 2')).toBe('B = 2')
    expect(andWhere('', null)).toBe(null)
    expect(andWhere('A = 1', '  ')).toBe('A = 1')
  })

  test('searchWhere keeps the layer filter and escapes the text', () => {
    const w = searchWhere(['ADDRESS', 'bad name'], "5th & 'Main'%", "STATUS = 'A'")
    expect(w).toBe("(STATUS = 'A') AND (UPPER(ADDRESS) LIKE '%5TH & ''MAIN''\\%%' ESCAPE '\\')")
    expect(searchWhere(['bad name'], 'x')).toBe(null)
  })
})

describe('numbers', () => {
  test('a value is a number only when all of it is', () => {
    expect(toStrictNumber('10026 01001')).toBeNaN()
    expect(toStrictNumber('2945-011-00-001')).toBeNaN()
    expect(toStrictNumber(' 12.5 ')).toBe(12.5)
    expect(toStrictNumber('1e3')).toBe(1000)
    expect(toStrictNumber(7)).toBe(7)
    expect(toStrictNumber(null)).toBeNaN()
  })

  test('haversine distance', () => {
    // One degree of latitude is about 111.2 km
    expect(Math.round(haversineMeters([-108.55, 39.06], [-108.55, 40.06]) / 100)).toBe(1112)
    expect(haversineMeters([-108.55, 39.06], [-108.55, 39.06])).toBe(0)
  })
})

describe('map layer filters', () => {
  const svc = 'https://gis.example.org/arcgis/rest/services/Parcels/FeatureServer'

  test('service URLs compare without case, query or trailing slash', () => {
    expect(normalizeServiceUrl(`${svc}/0/?token=abc`)).toBe(`${svc}/0`.toLowerCase())
    expect(layerServiceUrl(svc, 3)).toBe(`${svc}/3`.toLowerCase())
    expect(layerServiceUrl(`${svc}/2`, 3)).toBe(`${svc}/2`.toLowerCase())
  })

  test('finds the definition expression of the matching map layer', () => {
    const layers = [
      { url: svc, layerId: 1, definitionExpression: "ZONE = 'R-4'" },
      { url: svc, layerId: 0, definitionExpression: "STATUS = 'Active'" },
      { url: `${svc}/5`, definitionExpression: '  ' }
    ]
    expect(findLayerFilter(`${svc}/0`, layers)).toBe("STATUS = 'Active'")
    expect(findLayerFilter(`${svc}/5`, layers)).toBe(null)
    expect(findLayerFilter(`${svc}/9`, layers)).toBe(null)
    expect(findLayerFilter('', layers)).toBe(null)
  })
})
