/**
 * Property Report and AI Chat (off unless turned on in settings).
 *
 * Experience Builder 1.22 has an AI Chat (beta) that can call "AI actions" a widget
 * offers. With the setting on, this widget offers two: run a report for an address,
 * and read the report now on screen. The chat gets a short summary of the report,
 * built here.
 *
 * Pure logic: no Experience Builder or Maps SDK imports, so this file is unit tested
 * with the node --test loader (tests/aiReport.test.cjs).
 *
 * What leaves the widget: only what summarizeReport returns. It is capped in every
 * direction (sections, layers, records, fields, text length) because the summary is
 * sent to the AI service the organization configured for AI Chat.
 */

/** Off for any value but true, so apps saved before the setting existed are unchanged. */
export function aiChatEnabled (config: any): boolean {
  return !!config && config.enableAiChatActions === true
}

/** The channel the action module and the widget talk over. One per widget in the app. */
export function aiChannel (widgetId: string): string {
  return `property-report-${widgetId}`
}

export const AI_MAX_SECTIONS = 20
export const AI_MAX_LAYERS = 8
export const AI_MAX_RECORDS = 3
export const AI_MAX_FIELDS = 12
export const AI_MAX_TEXT = 120
export const AI_MAX_ADDRESS = 200

export interface AiLayerSummary { name: string, count: number, records: Array<{ [field: string]: string | number | boolean | null }> }
export interface AiSectionSummary { title: string, features: number, layers: AiLayerSummary[] }
export interface AiReportSummary {
  /** 'report' with results, 'empty' when nothing has been searched, 'notFound' or 'error' with a message. */
  status: 'report' | 'empty' | 'notFound' | 'error' | 'timeout'
  address: string
  message?: string
  header?: { [field: string]: string | number | boolean | null }
  sections?: AiSectionSummary[]
  /** True when sections, layers, records or fields were left out to keep the summary short. */
  shortened?: boolean
}

const SKIP_FIELD = /^(objectid|fid|globalid|shape|shape[._]{1,2}(length|area)|shape\.st(length|area)\(\)|st_(length|area)\(shape\))$/i

function clean (v: any): string | number | boolean | null {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'number') return isFinite(v) ? v : null
  if (typeof v === 'boolean') return v
  if (typeof v === 'object') return null // geometry and nested objects never go in the summary
  const s = String(v).replace(/\s+/g, ' ').trim()
  return s.length > AI_MAX_TEXT ? s.slice(0, AI_MAX_TEXT - 1) + '\u2026' : s
}

function pickFields (attrs: any, state: { shortened: boolean }): { [field: string]: string | number | boolean | null } {
  const out: { [field: string]: string | number | boolean | null } = {}
  let n = 0
  for (const key of Object.keys(attrs || {})) {
    if (SKIP_FIELD.test(key)) continue
    const v = clean(attrs[key])
    if (v === null) continue
    if (n >= AI_MAX_FIELDS) { state.shortened = true; break }
    out[key] = v
    n++
  }
  return out
}

export interface AiReportInput {
  address?: string
  error?: string | null
  headerInfo?: { [field: string]: any } | null
  /** The widget's section results: { sectionConfig: { title }, totalFeatures, layerResults: [{ layerConfig: { name }, features: [{ attributes }] }] }. */
  results?: any[]
}

/** A short, plain summary of the report on screen. Never includes geometry. */
export function summarizeReport (input: AiReportInput): AiReportSummary {
  const address = String(input?.address ?? '').slice(0, AI_MAX_ADDRESS)
  if (input?.error) return { status: /not found/i.test(String(input.error)) ? 'notFound' : 'error', address, message: String(input.error).slice(0, 300) }
  const results = Array.isArray(input?.results) ? input.results : []
  if (results.length === 0 && !input?.headerInfo) return { status: 'empty', address }
  const state = { shortened: false }
  const sections: AiSectionSummary[] = []
  for (const r of results) {
    if (sections.length >= AI_MAX_SECTIONS) { state.shortened = true; break }
    const layers: AiLayerSummary[] = []
    for (const lr of (Array.isArray(r?.layerResults) ? r.layerResults : [])) {
      if (layers.length >= AI_MAX_LAYERS) { state.shortened = true; break }
      const features: any[] = Array.isArray(lr?.features) ? lr.features : []
      if (features.length > AI_MAX_RECORDS) state.shortened = true
      layers.push({
        name: String(lr?.layerConfig?.name ?? lr?.layerConfig?.title ?? lr?.layerConfig?.label ?? '').slice(0, AI_MAX_TEXT),
        count: features.length,
        records: features.slice(0, AI_MAX_RECORDS).map(f => pickFields(f?.attributes ?? f, state))
      })
    }
    sections.push({
      title: String(r?.sectionConfig?.title ?? r?.sectionConfig?.name ?? '').slice(0, AI_MAX_TEXT),
      features: Number(r?.totalFeatures) || layers.reduce((s, l) => s + l.count, 0),
      layers
    })
  }
  const summary: AiReportSummary = { status: 'report', address, sections }
  if (input?.headerInfo) summary.header = pickFields(input.headerInfo, state)
  if (state.shortened) summary.shortened = true
  return summary
}

/** The address an AI action may search for: trimmed, one line, capped. Empty means "not usable". */
export function cleanAddress (raw: any): string {
  if (typeof raw !== 'string') return ''
  return raw.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, AI_MAX_ADDRESS)
}
