package expo.modules.liveupdates

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.edit
import androidx.core.net.toUri
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import java.util.Calendar
import java.util.TimeZone

private const val LIVE_CHANNEL = "live-updates"
private const val WALK_CHANNEL = "class-walk"
private const val NOTIFICATION_ID = 5810
private const val MINUTE = 60_000L
private const val PROGRESS_STEPS = 100
private const val BADGE_REST = 0xFF55555F.toInt()

/** Shows the card for this moment from the saved plan, then sleeps until the next change. */
internal object LiveUpdates {
  const val ACTION_DISMISS = "expo.modules.liveupdates.DISMISS"
  const val ACTION_HIDE_TODAY = "expo.modules.liveupdates.HIDE_TODAY"
  const val EXTRA_ID = "id"

  private fun prefs(context: Context) = context.getSharedPreferences("live-updates", Context.MODE_PRIVATE)

  @Synchronized
  fun refresh(context: Context, now: Long = System.currentTimeMillis()) {
    val manager = NotificationManagerCompat.from(context)
    val hidden = prefs(context).getStringSet("dismissed", emptySet()).orEmpty()
    val hiddenUntil = prefs(context).getLong("hiddenUntil", 0)
    val cards = LivePlan.load(context).filter {
      it.end > now && it.id !in hidden && (it.isDeadline || it.from >= hiddenUntil)
    }

    val showing = if (manager.areNotificationsEnabled()) current(cards, now) else emptyList()
    val tags = showing.map { it.id }.toSet()
    val system = context.getSystemService(NotificationManager::class.java)
    system.activeNotifications
      .filter { it.id == NOTIFICATION_ID && it.tag !in tags }
      .forEach { manager.cancel(it.tag, it.id) }
    if (showing.isNotEmpty()) createChannels(manager)
    for (card in showing) {
      try {
        manager.notify(card.id, NOTIFICATION_ID, build(context, card, now))
      } catch (_: SecurityException) {
        // Permission was taken away between the check and the post.
      }
    }
    runChecks(context, cards, now)
    schedule(context, cards, showing, now)
  }

  /** Deadlines always show. A class in progress wins over the next one, so only one is pinned. */
  private fun current(cards: List<LiveCard>, now: Long): List<LiveCard> {
    val open = cards.filter { it.from <= now }
    val pinned = open.filter { it.isPinned && !it.isDeadline }
    val live = pinned.firstOrNull { it.start <= now } ?: pinned.minByOrNull { it.start }
    return listOfNotNull(live) + open.filter { it.isDeadline || !it.isPinned }
  }

  private fun createChannels(manager: NotificationManagerCompat) {
    manager.createNotificationChannelsCompat(
      listOf(
        NotificationChannelCompat.Builder(LIVE_CHANNEL, NotificationManagerCompat.IMPORTANCE_DEFAULT)
          .setName("Live class and deadline bar").setSound(null, null).setVibrationEnabled(false).setShowBadge(false)
          .build(),
        NotificationChannelCompat.Builder(WALK_CHANNEL, NotificationManagerCompat.IMPORTANCE_DEFAULT)
          .setName("Class in another room").build(),
      ),
    )
  }

  /** The app's own notification logo, which expo-notifications names in the manifest. */
  private fun logo(context: Context): Int {
    val info = context.packageManager.getApplicationInfo(context.packageName, PackageManager.GET_META_DATA)
    val logo = info.metaData?.getInt("expo.modules.notifications.default_notification_icon") ?: 0
    return if (logo != 0) logo else R.drawable.live_class
  }

  private fun open(context: Context, card: LiveCard): PendingIntent = PendingIntent.getActivity(
    context, card.id.hashCode(),
    Intent(Intent.ACTION_VIEW, "bunkialo://${card.link}".toUri()).setPackage(context.packageName),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun tell(context: Context, action: String, card: LiveCard): PendingIntent = PendingIntent.getBroadcast(
    context, card.id.hashCode(),
    Intent(context, LiveUpdatesReceiver::class.java).setAction(action).putExtra(EXTRA_ID, card.id),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun build(context: Context, card: LiveCard, now: Long): android.app.Notification {
    val started = now >= card.start
    val color = Color.parseColor(card.color)
    val builder = NotificationCompat.Builder(context, if (card.isAlert) WALK_CHANNEL else LIVE_CHANNEL)
      .setSmallIcon(logo(context))
      .setColor(color)
      .setContentTitle(card.title)
      .setContentText(card.text)
      .setSubText((if (started) card.during else card.before).ifEmpty { null })
      .setContentIntent(open(context, card))
      .setDeleteIntent(tell(context, ACTION_DISMISS, card))
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOnlyAlertOnce(true)
      // Its own group, or Android folds a countdown and a class into one closed stack.
      .setGroup(card.id)
      // The system counts down to this time by itself, in the card and in the status bar chip.
      .setShowWhen(card.kind != "morning" && card.kind != "meal")
      .setWhen(if (started) card.end else card.start)
      .setTimeoutAfter(card.end - now)
    if (card.action != null) builder.addAction(0, card.action, open(context, card))
    if (!card.isDeadline) builder.addAction(0, "Hide today", tell(context, ACTION_HIDE_TODAY, card))

    if (!card.isPinned) {
      builder.setAutoCancel(true).setCategory(NotificationCompat.CATEGORY_REMINDER)
      card.picture?.let {
        val picture = paintPicture(it)
        builder.setLargeIcon(thumbnail(picture)).setStyle(
          NotificationCompat.BigPictureStyle().bigPicture(picture)
            .bigLargeIcon(null as android.graphics.Bitmap?).setSummaryText(card.detail ?: card.text),
        )
      }
      return builder.build()
    }

    val ring = card.ring.takeIf { started || card.marked }
    (ring?.let(::paintRing) ?: cardPhoto(card))?.let(builder::setLargeIcon)
    builder.setOngoing(true).setRequestPromotedOngoing(true).setCategory(NotificationCompat.CATEGORY_PROGRESS)
    if (card.isDeadline) builder.setUsesChronometer(true).setChronometerCountDown(true)
    // Before class the line runs through the break toward it. After that it runs through the class.
    val (from, to) = if (started) card.start to card.end else card.from to card.start
    val progress = ((now - from) * PROGRESS_STEPS / (to - from).coerceAtLeast(1)).toInt().coerceIn(0, PROGRESS_STEPS)
    if (Build.VERSION.SDK_INT >= 36) {
      val glyph = when {
        card.isDeadline -> R.drawable.live_deadline
        card.marked -> R.drawable.live_marked
        started -> R.drawable.live_class
        else -> R.drawable.live_walk
      }
      val style = NotificationCompat.ProgressStyle().setProgressTrackerIcon(badge(context, glyph, color))
      val day = card.day.takeIf { started }
      if (day == null) {
        style.addProgressSegment(NotificationCompat.ProgressStyle.Segment(PROGRESS_STEPS).setColor(color)).setProgress(progress)
      } else {
        // The whole day, a minute at a time, each class in its own colour.
        for ((minutes, shade) in day.parts) {
          style.addProgressSegment(NotificationCompat.ProgressStyle.Segment(minutes).setColor(Color.parseColor(shade)))
        }
        style.setProgress(((now - day.start) / MINUTE).toInt().coerceIn(0, day.parts.sumOf { it.first }))
      }
      if (!started) style.setProgressEndIcon(badge(context, R.drawable.live_class, BADGE_REST))
      builder.setStyle(style)
    } else {
      builder.setProgress(PROGRESS_STEPS, progress, false)
    }
    return builder.build()
  }

  fun dismiss(context: Context, id: String) {
    val known = LivePlan.load(context).mapTo(HashSet()) { it.id }
    val dismissed = prefs(context).getStringSet("dismissed", emptySet()).orEmpty()
    prefs(context).edit { putStringSet("dismissed", dismissed.filterTo(HashSet()) { it in known } + id) }
  }

  /** Hides classes and meals until midnight on campus. Deadlines still show. */
  fun hideToday(context: Context) {
    val midnight = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata")).apply {
      add(Calendar.DAY_OF_YEAR, 1)
      set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }
    prefs(context).edit { putLong("hiddenUntil", midnight.timeInMillis) }
  }

  /** Asks the app to look at the LMS again, once for each planned moment. */
  private fun runChecks(context: Context, cards: List<LiveCard>, now: Long) {
    val last = prefs(context).getLong("checkedAt", 0)
    if (cards.none { card -> card.checks.any { it in (last + 1)..now } }) return
    prefs(context).edit { putLong("checkedAt", now) }
    val request = OneTimeWorkRequestBuilder<DueCheckWork>()
      .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
      .build()
    WorkManager.getInstance(context).enqueueUniqueWork("live-updates-check", ExistingWorkPolicy.KEEP, request)
  }

  private fun schedule(context: Context, cards: List<LiveCard>, showing: List<LiveCard>, now: Long) {
    // Sound and LMS checks must happen on time. A silent card only matters once the phone is awake.
    val wake = cards.flatMap { card -> card.checks + if (card.isAlert) listOf(card.from) else emptyList() }
    val quiet = cards.flatMap { listOf(it.from, it.start, it.end) } +
      if (showing.any { it.isPinned }) listOf(now + 5 * MINUTE) else emptyList()
    setAlarm(context, 5811, AlarmManager.RTC_WAKEUP, wake.filter { it > now }.minOrNull(), now)
    setAlarm(context, 5812, AlarmManager.RTC, quiet.filter { it > now }.minOrNull(), now)
  }

  private fun setAlarm(context: Context, code: Int, type: Int, time: Long?, now: Long) {
    val manager = context.getSystemService(AlarmManager::class.java)
    val pending = PendingIntent.getBroadcast(
      context, code, Intent(context, LiveUpdatesReceiver::class.java),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    when {
      time == null -> manager.cancel(pending)
      type == AlarmManager.RTC_WAKEUP && (Build.VERSION.SDK_INT < 31 || manager.canScheduleExactAlarms()) ->
        manager.setExactAndAllowWhileIdle(type, time, pending)
      // Android lets an unexact alarm slip by most of its delay, so a far one needs a window.
      time - now > 13 * MINUTE -> manager.setWindow(type, time, 10 * MINUTE, pending)
      else -> manager.set(type, time, pending)
    }
  }
}
