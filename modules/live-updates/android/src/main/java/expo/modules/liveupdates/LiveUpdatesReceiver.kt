package expo.modules.liveupdates

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class LiveUpdatesReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      LiveUpdates.ACTION_DISMISS -> intent.getStringExtra(LiveUpdates.EXTRA_ID)?.let { LiveUpdates.dismiss(context, it) }
      LiveUpdates.ACTION_HIDE_TODAY -> LiveUpdates.hideToday(context)
    }
    LiveUpdates.refresh(context)
  }
}
