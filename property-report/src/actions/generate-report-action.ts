/**
 * Generate Report Message Action
 *
 * Allows the Property Report widget to be triggered by other widgets
 * (Search, Map, Near Me, Feature Info, etc.) through the ExB message
 * action framework.
 *
 * When triggered it passes the geometry (point) to the Property Report
 * widget via MutableStoreManager so the widget can run its query.
 *
 * With "Report on the whole selection" turned on in the action's settings, a
 * selection change also passes every selected feature (shapes, object ids and
 * the layer they came from), and the widget reports on all of them together.
 */
import {
    AbstractMessageAction,
    MessageType,
    MutableStoreManager,
    getAppStore,
    appActions
} from 'jimu-core'
import type {
    Message,
    MessageDescription,
    DataRecordsSelectionChangeMessage,
    DataRecordSetChangeMessage
} from 'jimu-core'

// Most features a selection report will take. Past this the merged shape gets slow to build.
const MAX_SELECTION_FEATURES = 2000

interface SelectionPayload {
    count: number
    geometries: any[]
    objectIds: number[]
    layerUrl: string | null
}

/** Everything the widget needs to report on a set of selected records. Never throws. */
const buildSelection = (records: any[]): SelectionPayload | null => {
    try {
        const used = records.slice(0, MAX_SELECTION_FEATURES)
        const geometries: any[] = []
        const objectIds: number[] = []
        let idsComplete = true
        let layerUrl: string | null = null

        used.forEach((record: any) => {
            const feature = record?.feature ?? record?.data
            const geometry = feature?.geometry ?? record?.geometry ?? null
            if (geometry) geometries.push(geometry)

            const rawId = typeof record?.getId === 'function' ? record.getId() : undefined
            const id = Number(rawId)
            if (rawId === undefined || rawId === null || rawId === '' || !isFinite(id)) idsComplete = false
            else objectIds.push(id)

            if (!layerUrl) {
                const ds = record?.dataSource
                const main = (typeof ds?.getMainDataSource === 'function' ? ds.getMainDataSource() : null) ?? ds
                const url = main?.getDataSourceJson?.()?.url ?? main?.url ?? ds?.url ?? null
                // Only a URL that names one layer is safe to query by object id
                if (typeof url === 'string' && /\/(FeatureServer|MapServer)\/\d+\/?$/i.test(url.split('?')[0])) layerUrl = url
            }
        })

        const ids = idsComplete && layerUrl ? objectIds : []
        if (geometries.length === 0 && ids.length === 0) return null
        // One selected point (a search result, a clicked address) is an ordinary point report
        if (used.length === 1 && geometries.length === 1 &&
            (geometries[0].type === 'point' || (typeof geometries[0].x === 'number' && typeof geometries[0].y === 'number'))) return null
        return { count: used.length, geometries, objectIds: ids, layerUrl: ids.length > 0 ? layerUrl : null }
    } catch (e) {
        return null
    }
}

export default class GenerateReportAction extends AbstractMessageAction {
    filterMessageDescription(messageDescription: MessageDescription): boolean {
        return [
            MessageType.DataRecordsSelectionChange,
            MessageType.DataRecordSetChange,
            MessageType.ExtentChange,
            'LOCATION_CHANGE' as any
        ].includes(messageDescription.messageType)
    }

    filterMessage(_message: Message): boolean {
        return true
    }

    getSettingComponentUri(_messageType: MessageType, _messageWidgetId?: string): string {
        return 'actions/generate-report-action-setting'
    }

    onExecute(message: Message, actionConfig?: any): Promise<boolean> {
        let point: { x: number; y: number; spatialReference?: any } | null = null
        let address: string | null = null
        let selection: SelectionPayload | null = null
        const autoOpenSection: string | null = actionConfig?.autoOpenSection ?? null

        switch (message.type) {
            case MessageType.DataRecordsSelectionChange: {
                const selMsg = message as DataRecordsSelectionChangeMessage
                if (selMsg.records && selMsg.records.length > 0) {
                    if (actionConfig?.reportOnSelection === true) {
                        selection = buildSelection(selMsg.records as any[])
                    }
                    const record = selMsg.records[0] as any
                    const feature = record?.feature ?? record?.data
                    const geometry = feature?.geometry ?? record?.geometry
                    if (geometry) {
                        if (geometry.type === 'point') {
                            point = {
                                x: geometry.x,
                                y: geometry.y,
                                spatialReference: geometry.spatialReference?.toJSON?.() ?? geometry.spatialReference ?? { wkid: 4326 }
                            }
                        } else if (geometry.extent) {
                            const center = geometry.extent.center ?? geometry.extent
                            point = {
                                x: center.x ?? (geometry.extent.xmin + geometry.extent.xmax) / 2,
                                y: center.y ?? (geometry.extent.ymin + geometry.extent.ymax) / 2,
                                spatialReference: geometry.spatialReference?.toJSON?.() ?? geometry.spatialReference ?? { wkid: 4326 }
                            }
                        }
                    }
                    const attrs = feature?.attributes ?? record?.getData?.() ?? {}
                    address = attrs.Match_addr ?? attrs.address ?? attrs.Address ??
                        attrs.StAddr ?? attrs.ShortLabel ?? attrs.PlaceName ?? null
                }
                break
            }

            case MessageType.DataRecordSetChange: {
                const setMsg = message as DataRecordSetChangeMessage
                const records = (setMsg as any).records ?? (setMsg as any).dataRecordSet?.records
                if (records && records.length > 0) {
                    const record = records[0] as any
                    const feature = record?.feature ?? record?.data
                    const geometry = feature?.geometry ?? record?.geometry
                    if (geometry) {
                        if (geometry.type === 'point') {
                            point = {
                                x: geometry.x,
                                y: geometry.y,
                                spatialReference: geometry.spatialReference?.toJSON?.() ?? geometry.spatialReference ?? { wkid: 4326 }
                            }
                        } else if (geometry.extent) {
                            const center = geometry.extent.center ?? geometry.extent
                            point = {
                                x: center.x ?? (geometry.extent.xmin + geometry.extent.xmax) / 2,
                                y: center.y ?? (geometry.extent.ymin + geometry.extent.ymax) / 2,
                                spatialReference: geometry.spatialReference?.toJSON?.() ?? geometry.spatialReference ?? { wkid: 4326 }
                            }
                        }
                    }
                    const attrs = feature?.attributes ?? record?.getData?.() ?? {}
                    address = attrs.Match_addr ?? attrs.address ?? attrs.Address ??
                        attrs.StAddr ?? attrs.ShortLabel ?? attrs.PlaceName ?? null
                }
                break
            }

            default: {
                const anyMsg = message as any
                const loc = anyMsg.location ?? anyMsg.point
                if (loc) {
                    point = {
                        x: loc.x ?? loc.longitude,
                        y: loc.y ?? loc.latitude,
                        spatialReference: loc.spatialReference?.toJSON?.() ?? loc.spatialReference ?? { wkid: 4326 }
                    }
                }
                break
            }
        }

        if (point || selection) {
            MutableStoreManager.getInstance().updateStateValue(this.widgetId, 'actionPoint', {
                point,
                address,
                autoOpenSection,
                selection,
                timestamp: Date.now()
            })

            getAppStore().dispatch(
                appActions.widgetStatePropChange(this.widgetId, 'actionTriggered', true)
            )

            return Promise.resolve(true)
        }

        console.warn('GenerateReportAction: No valid point geometry found in message', message.type)
        return Promise.resolve(true)
    }
}
