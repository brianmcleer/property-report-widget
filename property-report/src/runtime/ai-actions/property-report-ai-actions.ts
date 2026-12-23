/**
 * Property Report - AI actions for Experience Builder's AI Chat (beta).
 *
 * Declared in manifest.json (aiActions.uri). The AI framework loads this file and
 * asks getActions(widgetId) what the widget offers. Nothing is offered unless the
 * builder turned on "AI Chat actions" in the widget settings, so an app that does
 * not use the setting behaves exactly as before.
 *
 * The actions do no work themselves: they ask the running widget over an rpc
 * channel (registered in widget.tsx), the way Esri's Measurement widget does.
 */
import { getAppStore, OutputType, rpc } from 'jimu-core'
import type { AIActionResult, WidgetDynamicAIAction } from 'jimu-core'
import { zod as z } from 'jimu-ai'
import { aiChatEnabled, aiChannel, cleanAddress } from '../aiReport'
import type { AiReportSummary } from '../aiReport'

const isEnabled = (widgetId: string): boolean => {
  const state: any = getAppStore().getState()
  const appState = state.appStateInBuilder || state
  return aiChatEnabled(appState.appConfig?.widgets?.[widgetId]?.config)
}

export function description (widgetId: string): string {
  return isEnabled(widgetId)
    ? 'Look up a property by address or parcel number and read the property report: the layers that cover the property and their values.'
    : 'Property Report AI actions are turned off for this widget.'
}

const result = (summary: AiReportSummary): AIActionResult => ({
  status: 'completed',
  description: summary.status === 'report'
    ? `Property report for ${summary.address || 'the searched location'}.`
    : summary.status === 'empty'
      ? 'No property has been searched yet.'
      : (summary.message || 'The property report could not be produced.'),
  output: { type: OutputType.MESSAGE, payload: JSON.stringify(summary) }
})

export async function getPropertyReport (widgetId: string): Promise<AIActionResult> {
  const summary: AiReportSummary = await rpc.call(aiChannel(widgetId), 'getReport')
  return result(summary)
}
getPropertyReport.schema = z.object({})

const runSchema = z.object({
  address: z.string().trim().min(3).max(200).describe('The street address or parcel number to look up, as one line of text. Use the exact text the person gave.')
}).strict()
export interface RunPropertyReportParam { address: string }

export async function runPropertyReport (widgetId: string, param: RunPropertyReportParam): Promise<AIActionResult> {
  const address = cleanAddress(param?.address)
  if (!address) {
    return { status: 'completed', description: 'No address was given.', output: { type: OutputType.MESSAGE, payload: JSON.stringify({ status: 'error', address: '', message: 'No address was given.' }) } }
  }
  const summary: AiReportSummary = await rpc.call(aiChannel(widgetId), 'runReport', { address }, { timeout: 90_000 })
  return result(summary)
}
runPropertyReport.schema = runSchema

export function getActions (widgetId: string): WidgetDynamicAIAction[] {
  if (!isEnabled(widgetId)) return []
  return [
    {
      name: 'runPropertyReport',
      label: 'Run a property report',
      description: 'Search the Property Report widget for an address or parcel number and return a summary of the report: each section, the layers in it, how many features were found and their main values. The report also shows in the widget.',
      fn: runPropertyReport
    },
    {
      name: 'getPropertyReport',
      label: 'Read the property report',
      description: 'Return a summary of the property report currently shown in the Property Report widget, without running a new search.',
      fn: getPropertyReport,
      isReadOnly: true
    }
  ]
}
