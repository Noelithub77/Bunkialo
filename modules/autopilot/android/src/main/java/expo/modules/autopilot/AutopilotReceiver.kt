package expo.modules.autopilot

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AutopilotReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      CALL -> Call.readFrom(intent)?.let { call(context, it) }
      STOP -> AlarmService.stop(context)
      SNOOZE -> AlarmService.snooze(context)
      CANCEL_SNOOZE -> Autopilot.cancelSnooze(context)
    }
    Autopilot.refresh(context, afterRestart = intent.action in RESTARTS)
  }

  private fun call(context: Context, call: Call) {
    if (call.kind == Call.Kind.WAKE) {
      Autopilot.markRung(context, call)
      Autopilot.cancelSnooze(context)
      AlarmService.start(context, call)
      return
    }
    Notices.showNudge(context, call)
    // The buzz stops with the process, so Android has to know that this is still busy.
    val busy = goAsync()
    Buzz.nudge(context) { busy.finish() }
  }

  companion object {
    const val CALL = "expo.modules.autopilot.CALL"
    const val STOP = "expo.modules.autopilot.STOP"
    const val SNOOZE = "expo.modules.autopilot.SNOOZE"
    const val CANCEL_SNOOZE = "expo.modules.autopilot.CANCEL_SNOOZE"
    private val RESTARTS = setOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED)
  }
}
