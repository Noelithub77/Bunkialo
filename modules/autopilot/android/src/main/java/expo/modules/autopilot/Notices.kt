package expo.modules.autopilot

import android.app.Activity
import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.text.format.DateFormat
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.util.Calendar
import java.util.Date

private const val ALARM_CHANNEL = "autopilot-alarm"
private const val NUDGE_CHANNEL = "autopilot-nudge"
private const val INFO_CHANNEL = "autopilot-info"
private const val NUDGE_ID = 5902
private const val SNOOZED_ID = 5903
private const val MISSED_ID = 5904



/** "8 am" or "8:10 am", and "8:00" on a phone that uses 24 hours. */
internal fun clock(context: Context, time: Long): String {
  if (DateFormat.is24HourFormat(context)) return DateFormat.format("H:mm", Date(time)).toString()
  val calendar = Calendar.getInstance().apply { timeInMillis = time }
  return DateFormat.format(if (calendar.get(Calendar.MINUTE) == 0) "h a" else "h:mm a", Date(time)).toString().lowercase()
}

internal object Notices {
  const val ALARM_ID = 5901

  private fun createChannels(manager: NotificationManagerCompat) {
    // The service and the receiver make the sound and vibration, so the channels stay silent.
    fun channel(id: String, name: String, importance: Int) = NotificationChannelCompat.Builder(id, importance)
      .setName(name).setSound(null, null).setVibrationEnabled(false).setShowBadge(false).build()
    manager.createNotificationChannelsCompat(
      listOf(
        channel(ALARM_CHANNEL, "Morning alarm", NotificationManagerCompat.IMPORTANCE_HIGH),
        channel(NUDGE_CHANNEL, "Class after a long break", NotificationManagerCompat.IMPORTANCE_HIGH),
        channel(INFO_CHANNEL, "Snoozed and missed alarms", NotificationManagerCompat.IMPORTANCE_LOW),
      ),
    )
  }

  /** The app's own notification logo, which expo-notifications names in the manifest. */
  private fun logo(context: Context): Int {
    val info = context.packageManager.getApplicationInfo(context.packageName, PackageManager.GET_META_DATA)
    val logo = info.metaData?.getInt("expo.modules.notifications.default_notification_icon") ?: 0
    return if (logo != 0) logo else R.drawable.autopilot_vibrate
  }

  private fun builder(context: Context, channel: String, color: Int): NotificationCompat.Builder {
    createChannels(NotificationManagerCompat.from(context))
    return NotificationCompat.Builder(context, channel)
      .setSmallIcon(logo(context)).setColor(color).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(Autopilot.openApp(context)).setAutoCancel(true)
  }

  private fun screen(context: Context, activity: Class<out Activity>, call: Call): PendingIntent = PendingIntent.getActivity(
    context, call.kind.ordinal,
    call.writeTo(Intent(context, activity)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun tell(context: Context, action: String): PendingIntent = PendingIntent.getBroadcast(
    context, 0, Intent(context, AutopilotReceiver::class.java).setAction(action),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun post(context: Context, id: Int, notification: Notification) {
    try {
      NotificationManagerCompat.from(context).notify(id, notification)
    } catch (_: SecurityException) {
      // Notifications are not allowed.
    }
  }

  /** Whether a ringing alarm can show its buttons. Without them it could not be stopped. */
  fun canShowAlarm(context: Context): Boolean {
    val manager = NotificationManagerCompat.from(context)
    createChannels(manager)
    return manager.areNotificationsEnabled() &&
      manager.getNotificationChannelCompat(ALARM_CHANNEL)?.importance != NotificationManagerCompat.IMPORTANCE_NONE
  }

  fun alarm(context: Context, call: Call): Notification {
    val screen = screen(context, AlarmActivity::class.java, call)
    return builder(context, ALARM_CHANNEL, SUN)
      .setContentTitle(call.title).setContentText(call.detail)
      .setCategory(NotificationCompat.CATEGORY_ALARM).setPriority(NotificationCompat.PRIORITY_MAX)
      .setContentIntent(screen).setFullScreenIntent(screen, true)
      .setOngoing(true).setAutoCancel(false).setShowWhen(false)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .addAction(0, "Snooze", tell(context, AutopilotReceiver.SNOOZE))
      .addAction(0, "Stop", tell(context, AutopilotReceiver.STOP))
      .build()
  }

  fun showNudge(context: Context, call: Call) {
    val left = call.start - System.currentTimeMillis()
    if (left <= 0) return
    val screen = screen(context, NudgeActivity::class.java, call)
    post(
      context, NUDGE_ID,
      builder(context, NUDGE_CHANNEL, SKY)
        .setContentTitle("Class in ${(left + MINUTE / 2) / MINUTE} min").setContentText("${call.title}, ${call.detail}")
        .setCategory(NotificationCompat.CATEGORY_REMINDER).setPriority(NotificationCompat.PRIORITY_MAX)
        .setContentIntent(screen).setFullScreenIntent(screen, true).setTimeoutAfter(left)
        .build(),
    )
  }

  fun cancelNudge(context: Context) = NotificationManagerCompat.from(context).cancel(NUDGE_ID)

  fun showSnoozed(context: Context, until: Long) = post(
    context, SNOOZED_ID,
    builder(context, INFO_CHANNEL, SUN).setContentTitle("Alarm at ${clock(context, until)}")
      .setOngoing(true).setAutoCancel(false).setShowWhen(false)
      .setTimeoutAfter(until - System.currentTimeMillis() + MINUTE)
      .addAction(0, "Cancel", tell(context, AutopilotReceiver.CANCEL_SNOOZE)).build(),
  )

  fun cancelSnoozed(context: Context) = NotificationManagerCompat.from(context).cancel(SNOOZED_ID)

  fun showMissed(context: Context, call: Call) = post(
    context, MISSED_ID,
    builder(context, INFO_CHANNEL, SUN).setContentTitle("You missed your ${clock(context, call.at)} alarm")
      .setContentText("${call.title}, ${call.detail}").build(),
  )

  fun cancelAll(context: Context) {
    for (id in listOf(NUDGE_ID, SNOOZED_ID)) NotificationManagerCompat.from(context).cancel(id)
  }
}
