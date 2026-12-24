package expo.modules.wifixnetwork

import android.Manifest
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.widget.RemoteViews
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/** Says that WiFix signed the phone in, also while the app is closed. */
internal object SignInNotice {
  private const val CHANNEL = "campus-wifi"
  private const val ID = 5821
  private const val HOUR_MS = 3_600_000L
  private const val TITLE = "You’re on campus Wi-Fi"

  /** Whoever pressed the button in the app already sees the answer there. */
  fun tell(context: Context, store: WifixStore, by: By) {
    if (store.notices && by != By.APP) show(context, by)
  }

  /** It pops up for a sign-in someone waits for. One that only renews a session arrives quietly. */
  fun show(context: Context, by: By) {
    if (Build.VERSION.SDK_INT >= 33 &&
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) return
    val manager = NotificationManagerCompat.from(context)
    manager.createNotificationChannel(
      NotificationChannelCompat.Builder(CHANNEL, NotificationManagerCompat.IMPORTANCE_HIGH)
        .setName("Campus Wi-Fi sign-in").setSound(null, null).setVibrationEnabled(false).setShowBadge(false).build(),
    )
    val open = PendingIntent.getActivity(
      context, ID, Intent(Intent.ACTION_VIEW, Uri.parse("bunkialo://wifix")).setPackage(context.packageName),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val text = if (by == By.SESSION_ENDED || by == By.LOOK) "WiFix signed you in again" else "WiFix signed you in"
    val notice = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(appLogo(context))
      .setColor(ContextCompat.getColor(context, R.color.wifix_good))
      // Watches and screen readers use these two.
      .setContentTitle(TITLE)
      .setContentText(text)
      .setStyle(NotificationCompat.DecoratedCustomViewStyle())
      .setCustomContentView(view(context, R.layout.wifix_notice, text))
      .setCustomBigContentView(view(context, R.layout.wifix_notice_open, text))
      .setContentIntent(open)
      .setAutoCancel(true)
      .setSilent(by !in listOf(By.PORTAL, By.TILE, By.ANDROID_SCREEN))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_STATUS)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setGroup(CHANNEL)
      .setTimeoutAfter(HOUR_MS)
      .build()
    manager.notify(ID, notice)
  }

  /** The drawings play by themselves, because Android runs an animated picture inside a progress circle. */
  internal fun view(context: Context, layout: Int, text: String) = RemoteViews(context.packageName, layout).apply {
    setTextViewText(R.id.title, TITLE)
    setTextViewText(R.id.text, text)
  }

  fun clear(context: Context) = NotificationManagerCompat.from(context).cancel(ID)

  /** The app's own notification logo, which expo-notifications names in the manifest. */
  private fun appLogo(context: Context): Int {
    val info = context.packageManager.getApplicationInfo(context.packageName, PackageManager.GET_META_DATA)
    val logo = info.metaData?.getInt("expo.modules.notifications.default_notification_icon") ?: 0
    return if (logo != 0) logo else R.drawable.wifix_tile
  }
}
