/**
 * Links built from a template with names in braces, such as
 *     https://example.org/permits?parcel={PARCEL_NUM}
 * Pure module (no esri or jimu imports), shared by the runtime and the Jest tests.
 */

const ALLOWED_SCHEMES = ['http', 'https', 'mailto', 'tel']

/**
 * The address a browser would really open, or null when it is not a web, mail or phone link.
 * Browsers drop tabs and line breaks inside an address, so they are dropped here before the
 * check ("java\tscript:" must not pass).
 */
export function safeLinkUrl (url: any): string | null {
  // eslint-disable-next-line no-control-regex
  const u = String(url ?? '').replace(/[\t\n\r]/g, '').replace(/^[\u0000- ]+/, '').trim()
  if (!u) return null
  const scheme = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(u)
  if (scheme) return ALLOWED_SCHEMES.indexOf(scheme[1].toLowerCase()) >= 0 ? u : null
  return u // no scheme: a path on this site
}

/** The names in braces a template uses, in order, without repeats. */
export function linkTokens (template: any): string[] {
  const names: string[] = []
  String(template ?? '').replace(/\{([^{}]+)\}/g, (m: string, name: string) => {
    const n = name.trim()
    if (n && names.indexOf(n) < 0) names.push(n)
    return m
  })
  return names
}

/**
 * Fills a template from `lookup`. Values are encoded for use inside an address, except when the
 * template is one name alone (the field holds the whole address). Null when a name has no value
 * or the result is not a safe link, so the button is left out instead of opening a broken page.
 */
export function buildLinkUrl (template: any, lookup: (name: string) => any): string | null {
  const tpl = String(template ?? '').trim()
  if (!tpl) return null
  const whole = /^\{([^{}]+)\}$/.test(tpl)
  let missing = false
  const filled = tpl.replace(/\{([^{}]+)\}/g, (m: string, name: string) => {
    let v: any
    try { v = lookup(name.trim()) } catch (e) { v = undefined }
    if (v === null || v === undefined || String(v).trim() === '') { missing = true; return '' }
    return whole ? String(v).trim() : encodeURIComponent(String(v).trim())
  })
  if (missing) return null
  return safeLinkUrl(filled)
}
