package expo.modules.autopilot

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.core.content.edit
import androidx.core.net.toUri

internal const val MINUTE = 60_000L
private const val SNOOZE_MINUTES = 10
/** After a restart, an alarm the phone slept through still rings if it is not older than this. */
private const val LATE_MINUTES = 15
private const val SAMPLE_DELAY = 10_000L

private const val WAKE_CODE = 5901
private const val NUDGE_CODE = 5902
private const val QUIET_CODE = 5903
private const val SNOOZE_CODE = 5904
private const val SAMPLE_CODE = 5905
private const val OPEN_CODE = 5906

/** Keeps the phone's alarms on the next moments of the saved plan. */
internal object Autopilot {
  private fun prefs(context: Context) = context.getSharedPreferences("autopilot", Context.MODE_PRIVATE)

  /** Sets every alarm again from the plan. `afterRestart` also catches an alarm the phone was off for. */
  @Synchronized
  fun refresh(context: Context, afterRestart: Boolean = false, now: Long = System.currentTimeMillis()) {
    val plan = AutopilotPlan.load(context)
    val calls = plan.filterIsInstance<Call>()
    val missedSince = if (afterRestart) maxOf(now - LATE_MINUTES * MINUTE, prefs(context).getLong("rungAt", 0)) else now
    val wake = calls.filter { it.kind == Call.Kind.WAKE && it.at > missedSince }.minByOrNull { it.at }
    if (wake == null) cancel(context, WAKE_CODE) else ring(context, WAKE_CODE, wake, wake.at)
    val nudge = calls.filter { it.kind == Call.Kind.NUDGE && it.at > now }.minByOrNull { it.at }
    if (nudge == null) cancel(context, NUDGE_CODE) else exact(context, NUDGE_CODE, nudge.at, callIntent(context, nudge))

    val quiet = plan.filterIsInstance<Quiet>()
    val edge = quiet.flatMap { listOf(it.at, it.until) }.filter { it > now }.minOrNull()
    if (edge == null) cancel(context, QUIET_CODE)
    else exact(context, QUIET_CODE, edge, Intent(context, AutopilotReceiver::class.java))
    // Last, because a phone that refuses the rule must still have its alarms.
    try {
      QuietRule.set(context, quiet.any { now >= it.at && now < it.until }, certain = afterRestart)
    } catch (error: RuntimeException) {
      Log.w("Autopilot", "Could not change Do Not Disturb", error)
    }
  }

  /** Turns everything off, also an alarm that is ringing or snoozed. */
  @Synchronized
  fun clear(context: Context) {
    AutopilotPlan.clear(context)
    for (code in listOf(WAKE_CODE, NUDGE_CODE, QUIET_CODE, SNOOZE_CODE)) cancel(context, code)
    AlarmService.stop(context)
    Notices.cancelAll(context)
    QuietRule.remove(context)
  }

  fun markRung(context: Context, call: Call) = prefs(context).edit { putLong("rungAt", call.at) }

  fun snooze(context: Context, call: Call) {
    val until = System.currentTimeMillis() + SNOOZE_MINUTES * MINUTE
    ring(context, SNOOZE_CODE, call, until)
    Notices.showSnoozed(context, until)
  }

  fun cancelSnooze(context: Context) {
    cancel(context, SNOOZE_CODE)
    Notices.cancelSnoozed(context)
  }

  /** A made-up class through the same alarms as a real one, with time to lock the phone first. */
  fun sample(context: Context, kind: Call.Kind) {
    val at = System.currentTimeMillis() + SAMPLE_DELAY
    val early = if (kind == Call.Kind.WAKE) 60 else 10
    val start = at + early * MINUTE
    val call = Call(kind, at, start, "Compiler Design", "${clock(context, start)}, BC 302")
    if (kind == Call.Kind.WAKE) ring(context, SAMPLE_CODE, call, at)
    else exact(context, SAMPLE_CODE, at, callIntent(context, call))
  }

  fun openApp(context: Context): PendingIntent = PendingIntent.getActivity(
    context, OPEN_CODE,
    Intent(Intent.ACTION_VIEW, "bunkialo://timetable".toUri()).setPackage(context.packageName),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun callIntent(context: Context, call: Call) =
    call.writeTo(Intent(context, AutopilotReceiver::class.java).setAction(AutopilotReceiver.CALL))

  private fun pending(context: Context, code: Int, intent: Intent, flags: Int) =
    PendingIntent.getBroadcast(context, code, intent, flags or PendingIntent.FLAG_IMMUTABLE)

  private fun canBeExact(manager: AlarmManager) = Build.VERSION.SDK_INT < 31 || manager.canScheduleExactAlarms()

  /** A real alarm clock: Android shows it on the lock screen and never delays it. */
  private fun ring(context: Context, code: Int, call: Call, at: Long) {
    val manager = context.getSystemService(AlarmManager::class.java)
    val pending = pending(context, code, callIntent(context, call), PendingIntent.FLAG_UPDATE_CURRENT)
    if (canBeExact(manager)) manager.setAlarmClock(AlarmManager.AlarmClockInfo(at, openApp(context)), pending)
    else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
  }

  private fun exact(context: Context, code: Int, at: Long, intent: Intent) {
    val manager = context.getSystemService(AlarmManager::class.java)
    val pending = pending(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT)
    if (canBeExact(manager)) manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
    else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
  }

  private fun cancel(context: Context, code: Int) {
    val action = if (code == QUIET_CODE) null else AutopilotReceiver.CALL
    val intent = Intent(context, AutopilotReceiver::class.java).setAction(action)
    val pending = pending(context, code, intent, PendingIntent.FLAG_NO_CREATE) ?: return
    context.getSystemService(AlarmManager::class.java).cancel(pending)
    pending.cancel()
  }
}
