import { safeLinkUrl, linkTokens, buildLinkUrl } from '../src/runtime/linkTemplate'

// Jest names, declared in this module only (no global declarations, so nothing clashes with
// @types/jest or @types/node in the client). ts-jest runs with diagnostics off.
declare const describe: (name: string, fn: () => void) => void
declare const test: (name: string, fn: () => void | Promise<void>) => void
declare const expect: any

const values: any = { PIN: '10026 01001', address: '250 N 5th St & Main', DOC: 'https://example.org/doc.pdf', EMPTY: '', BAD: 'javascript:alert(1)' }
const lookup = (name: string): any => values[name]

describe('header button links', () => {
  test('only web, mail and phone links are allowed', () => {
    expect(safeLinkUrl('https://example.org/a')).toBe('https://example.org/a')
    expect(safeLinkUrl('mailto:gis@example.org')).toBe('mailto:gis@example.org')
    expect(safeLinkUrl('tel:+15555550100')).toBe('tel:+15555550100')
    expect(safeLinkUrl('/apps/permits')).toBe('/apps/permits')
    expect(safeLinkUrl('javascript:alert(1)')).toBe(null)
    expect(safeLinkUrl(' java\tscript:alert(1)')).toBe(null)
    expect(safeLinkUrl('data:text/html,x')).toBe(null)
    expect(safeLinkUrl('')).toBe(null)
  })

  test('names in a template are listed once', () => {
    expect(linkTokens('https://x/{PIN}?a={address}&b={ PIN }')).toEqual(['PIN', 'address'])
  })

  test('values are encoded inside an address', () => {
    expect(buildLinkUrl('https://example.org/p?pin={PIN}&q={address}', lookup)).toBe('https://example.org/p?pin=10026%2001001&q=250%20N%205th%20St%20%26%20Main')
  })

  test('a field that holds the whole address is used as it is', () => {
    expect(buildLinkUrl('{DOC}', lookup)).toBe('https://example.org/doc.pdf')
    expect(buildLinkUrl('{BAD}', lookup)).toBe(null)
  })

  test('no link when a value is missing', () => {
    expect(buildLinkUrl('https://example.org/p?pin={NOPE}', lookup)).toBe(null)
    expect(buildLinkUrl('https://example.org/p?pin={EMPTY}', lookup)).toBe(null)
    expect(buildLinkUrl('', lookup)).toBe(null)
  })
})
