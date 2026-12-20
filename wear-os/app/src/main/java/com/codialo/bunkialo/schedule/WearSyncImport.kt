package com.codialo.bunkialo.schedule

import android.content.ComponentName
import android.content.Context
import android.net.Uri
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import com.codialo.bunkialo.complication.CourseComplicationService
import com.codialo.bunkialo.mess.MessMenuRepository
import com.codialo.bunkialo.tile.MainTileService
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.PutDataRequest
import com.google.android.gms.wearable.Wearable
import org.json.JSONObject
import java.util.concurrent.TimeUnit

const val TIMETABLE_SYNC_PATH = "/bunkialo/timetable"

private const val PREFERENCES_NAME = "bunkialo-wear-sync"
private const val APPLIED_UPDATED_AT_KEY = "appliedUpdatedAt"

/**
 * Applies a phone sync item once. Returns true when the stored timetable or menu changed.
 */
fun applySyncedItem(context: Context, item: DataItem): Boolean {
    if (item.uri.path != TIMETABLE_SYNC_PATH) return false
    val dataMap = DataMapItem.fromDataItem(item).dataMap
    val payload = dataMap.getString("payload") ?: return false
    val updatedAt = dataMap.getLong("updatedAt", 0L)

    val preferences = context.applicationContext
        .getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
    if (updatedAt != 0L && updatedAt <= preferences.getLong(APPLIED_UPDATED_AT_KEY, 0L)) return false

    WearTimetableRepository(context).savePayload(payload)
    try {
        val messMenu = JSONObject(payload).optJSONArray("messMenu")
        if (messMenu != null && messMenu.length() > 0) {
            MessMenuRepository(context).saveMenuJson(messMenu.toString())
        }
    } catch (_: Exception) {
        // Keep the timetable when the optional menu is malformed.
    }
    preferences.edit().putLong(APPLIED_UPDATED_AT_KEY, updatedAt).apply()
    return true
}

fun refreshSurfaces(context: Context) {
    TileService.getUpdater(context).requestUpdate(MainTileService::class.java)
    ComplicationDataSourceUpdateRequester.create(
        context,
        ComponentName(context, CourseComplicationService::class.java),
    ).requestUpdateAll()
}

/**
 * Reads the phone's last sync from the local Data Layer store. A fresh install or reinstall
 * gets no change event for an item that already exists, so the app checks on open.
 * Blocking: call off the main thread.
 */
fun importLatestSync(context: Context): Boolean {
    val uri = Uri.Builder().scheme(PutDataRequest.WEAR_URI_SCHEME).path(TIMETABLE_SYNC_PATH).build()
    val buffer = try {
        Tasks.await(Wearable.getDataClient(context).getDataItems(uri), 5, TimeUnit.SECONDS)
    } catch (_: Exception) {
        return false
    }
    val changed = buffer.use { items ->
        items.map { it.freeze() }
            .maxByOrNull { DataMapItem.fromDataItem(it).dataMap.getLong("updatedAt", 0L) }
            ?.let { applySyncedItem(context, it) } ?: false
    }
    if (changed) refreshSurfaces(context)
    return changed
}
