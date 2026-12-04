// Rules that hold across the source files (WIDGETHANDOFF playbook). They read the files as text.
// Jest names, declared in this module only (no global declarations, so nothing clashes with
// @types/jest or @types/node in the client). ts-jest runs with diagnostics off.
declare const describe: (name: string, fn: () => void) => void
declare const test: (name: string, fn: () => void | Promise<void>) => void
declare const expect: any
declare const require: (id: string) => any
declare const __dirname: string
export {}

const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const read = (rel: string): string => fs.readFileSync(path.join(root, rel), 'utf8')
const walk = (rel: string): string[] => {
  const out: string[] = []
  for (const entry of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const child = `${rel}/${entry.name}`
    if (entry.isDirectory()) out.push(...walk(child))
    else if (/\.tsx?$/.test(entry.name) && !/\.d\.ts$/.test(entry.name)) out.push(child)
  }
  return out
}
const keysOf = (rel: string): Set<string> => {
  const keys = new Set<string>()
  const re = /^\s+([A-Za-z0-9_]+)\s*:/gm
  const text = read(rel)
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) keys.add(m[1])
  return keys
}
const usedKeys = (files: string[]): Map<string, string> => {
  const used = new Map<string, string>()
  const patterns = [
    /(?<![A-Za-z0-9_.])(?:t|__t)\(\s*'([A-Za-z0-9_]+)'/g,
    /__tc\([^()]*?,\s*['"]([A-Za-z0-9_]+)['"]/g,
    /__m\.([A-Za-z0-9_]+)/g
  ]
  for (const file of files) {
    if (file.includes('/translations/')) continue
    const text = read(file)
    for (const re of patterns) {
      re.lastIndex = 0
      let m: RegExpExecArray | null
      while ((m = re.exec(text)) !== null) if (!used.has(m[1])) used.set(m[1], file)
    }
  }
  return used
}

describe('source rules', () => {
  test('settings never import esri modules (load them at click time instead)', () => {
    const bad = walk('src/setting').filter((f: string) => /from\s+['"]esri\/|import\(\s*['"]esri\//.test(read(f)))
    expect(bad).toEqual([])
  })

  test('runtime has no dynamic import()', () => {
    const bad = walk('src/runtime').filter((f: string) => /(?<![A-Za-z0-9_.])import\(\s*['"`]/.test(read(f)))
    expect(bad).toEqual([])
  })

  test('every translation key the code uses exists in English', () => {
    for (const part of ['runtime', 'setting']) {
      const keys = keysOf(`src/${part}/translations/default.ts`)
      const missing: string[] = []
      usedKeys(walk(`src/${part}`)).forEach((file: string, key: string) => { if (!keys.has(key)) missing.push(`${key} (${file})`) })
      expect(missing).toEqual([])
    }
  })

  test('versions agree', () => {
    const manifest = JSON.parse(read('manifest.json'))
    const pkg = JSON.parse(read('package.json'))
    const lock = JSON.parse(read('package-lock.json'))
    expect(pkg.version).toBe(manifest.version)
    expect(lock.version).toBe(manifest.version)
    expect(lock.packages[''].version).toBe(manifest.version)
    expect(read('CHANGELOG.md')).toContain(`## ${manifest.version} `)
  })
})
