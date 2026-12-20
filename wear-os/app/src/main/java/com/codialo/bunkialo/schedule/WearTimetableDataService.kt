package com.codialo.bunkialo.schedule

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.WearableListenerService

class WearTimetableDataService : WearableListenerService() {
    override fun onDataChanged(dataEvents: DataEventBuffer) {
        val changed = dataEvents.use { events ->
            events.filter { it.type == DataEvent.TYPE_CHANGED }
                .map { applySyncedItem(this, it.dataItem) }
                .any { it }
        }
        if (changed) refreshSurfaces(this)
    }
}
