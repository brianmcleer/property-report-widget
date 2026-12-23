'use strict'
// AI Chat actions: the off-by-default setting, the summary that is sent to the chat,
// and the wiring between the manifest, the action module and the widget.
// Run from the widget folder:   node --test "tests/*.test.cjs"
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs, readText, makeT } = require('./helpers/load.cjs')

const ai = loadTs('runtime/aiReport.ts')
const layer = (name, features) => ({ layerConfig: { name }, features: features.map(a => ({ attributes: a, geometry: { rings: [[[0, 0]]] } })) })
const section = (title, layers) => ({ sectionConfig: { title }, layerResults: layers, totalFeatures: layers.reduce((s, l) => s + l.features.length, 0) })

test('off unless enableAiChatActions is exactly true; the shipped config leaves it off', () => {
  for (const cfg of [undefined, null, {}, { enableAiChatActions: false }, { enableAiChatActions: 'true' }, { enableAiChatActions: 1 }]) {
    assert.equal(ai.aiChatEnabled(cfg), false, JSON.stringify(cfg))
  }
  assert.equal(ai.aiChatEnabled({ enableAiChatActions: true }), true)
  assert.equal(ai.aiChatEnabled(JSON.parse(readText('config.json'))), false)
})

test('summary of a report: sections, layers, counts and values, never geometry', () => {
  const s = ai.summarizeReport({
    address: '250 N 5th St',
    headerInfo: { PARCEL: '2945-143-00-001', OWNER: 'Example Owner', OBJECTID: 9 },
    results: [section('Zoning', [layer('Zoning districts', [{ OBJECTID: 1, ZONE: 'B-2', DESCRIPTION: 'Downtown Business', Shape__Area: 12.5 }])]), section('Flood', [layer('Flood zones', [])])]
  })
  assert.equal(s.status, 'report'); assert.equal(s.address, '250 N 5th St')
  assert.deepEqual(s.header, { PARCEL: '2945-143-00-001', OWNER: 'Example Owner' })
  assert.deepEqual(s.sections[0], { title: 'Zoning', features: 1, layers: [{ name: 'Zoning districts', count: 1, records: [{ ZONE: 'B-2', DESCRIPTION: 'Downtown Business' }] }] })
  assert.deepEqual(s.sections[1].layers[0], { name: 'Flood zones', count: 0, records: [] })
  assert.equal(s.shortened, undefined)
  assert.ok(!JSON.stringify(s).includes('rings'))
})

test('summary is capped in every direction and says when it was shortened', () => {
  const wide = {}; for (let i = 0; i < 40; i++) wide['F' + i] = 'v' + i
  const many = Array.from({ length: 10 }, () => ({ ...wide, NOTE: 'x'.repeat(500), BLANK: '', NOTHING: null, NESTED: { a: 1 } }))
  const s = ai.summarizeReport({ address: 'a'.repeat(500), results: Array.from({ length: 30 }, (_, i) => section('S' + i, Array.from({ length: 12 }, (_, j) => layer('L' + j, many)))) })
  assert.equal(s.address.length, ai.AI_MAX_ADDRESS)
  assert.equal(s.sections.length, ai.AI_MAX_SECTIONS)
  assert.equal(s.sections[0].layers.length, ai.AI_MAX_LAYERS)
  assert.equal(s.sections[0].layers[0].count, 10)
  assert.equal(s.sections[0].layers[0].records.length, ai.AI_MAX_RECORDS)
  assert.equal(Object.keys(s.sections[0].layers[0].records[0]).length, ai.AI_MAX_FIELDS)
  assert.equal(s.shortened, true)
  const long = ai.summarizeReport({ address: 'x', results: [section('S', [layer('L', [{ NOTE: 'y'.repeat(500), EMPTY: '', OBJ: { a: 1 } }])])] })
  assert.deepEqual(Object.keys(long.sections[0].layers[0].records[0]), ['NOTE'])
  assert.equal(long.sections[0].layers[0].records[0].NOTE.length, ai.AI_MAX_TEXT)
})

test('nothing searched, not found and errors', () => {
  assert.deepEqual(ai.summarizeReport({ address: '' }), { status: 'empty', address: '' })
  assert.deepEqual(ai.summarizeReport({}), { status: 'empty', address: '' })
  assert.equal(ai.summarizeReport({ address: 'zzz', error: 'Address not found. Try a different address.' }).status, 'notFound')
  const e = ai.summarizeReport({ address: 'zzz', error: 'Network error. Please check your connection.' })
  assert.equal(e.status, 'error'); assert.equal(e.sections, undefined)
  assert.equal(ai.summarizeReport({ address: 'x', results: 'junk' }).status, 'empty')
})

test('cleanAddress: one line, trimmed, capped, text only', () => {
  assert.equal(ai.cleanAddress('  250 N 5th St\n Grand Junction\t CO  '), '250 N 5th St Grand Junction CO')
  assert.equal(ai.cleanAddress('x'.repeat(900)).length, ai.AI_MAX_ADDRESS)
  for (const bad of [null, undefined, 42, {}, ['a']]) assert.equal(ai.cleanAddress(bad), '')
  assert.equal(ai.aiChannel('widget_7'), 'property-report-widget_7')
})

test('wiring: manifest, action module and widget agree, and nothing is offered while the setting is off', () => {
  const manifest = JSON.parse(readText('manifest.json'))
  assert.equal(manifest.aiActions.uri, 'runtime/ai-actions/property-report-ai-actions')
  const actions = readText('src/runtime/ai-actions/property-report-ai-actions.ts')
  assert.match(actions, /if \(!isEnabled\(widgetId\)\) return \[\]/)
  assert.match(actions, /aiChatEnabled\(appState\.appConfig\?\.widgets\?\.\[widgetId\]\?\.config\)/)
  for (const name of ['runPropertyReport', 'getPropertyReport']) {
    assert.match(actions, new RegExp(`export async function ${name} `)); assert.match(actions, new RegExp(`name: '${name}'`))
  }
  const widget = readText('src/runtime/widget.tsx')
  assert.match(widget, /if \(!aiOn \|\| !rpc \|\| typeof rpc\.register !== 'function'\) return/)
  for (const method of ['getReport', 'runReport']) {
    assert.match(widget, new RegExp(`rpc\\.register\\(channel, '${method}'`)); assert.match(actions, new RegExp(`'${method}'`))
  }
  assert.match(readText('src/setting/setting.tsx'), /enableAiChatActions === true/)
})

test('help guide: the chat line appears only when the setting is on', () => {
  const messages = loadTs('runtime/translations/default.ts').default
  const { buildHelpSections } = loadTs('runtime/helpSections.ts')
  const t = makeT(messages)
  const flags = (aiChat) => new Proxy({ aiChat }, { get: (o, k) => (k in o ? o[k] : true) })
  assert.ok(!JSON.stringify(buildHelpSections(t, flags(false))).includes(messages.helpTipsAi))
  assert.ok(JSON.stringify(buildHelpSections(t, flags(true))).includes(messages.helpTipsAi))
  assert.ok(!/[\u2013\u2014]/.test(messages.helpTipsAi))
  assert.ok(!/\b(instance|session|persist|sync|toggle|modal)\b/i.test(messages.helpTipsAi))
})
