package expo.modules.wifixnetwork

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.os.Build
import androidx.work.BackoffPolicy
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import java.util.concurrent.TimeUnit

/**
 * Auto reconnect. Android wakes the app when it finds Wi-Fi captive, even after the app's process
 * has ended. That covers joining campus Wi-Fi. It does not cover a session that the portal ends
 * later, because Android goes on trusting the Wi-Fi. For that the portal's own clock is watched,
 * and a small look every 15 minutes catches the rest.
 *
 * Android fires such a request once, then drops every request with an equal intent a few seconds
 * later. So each registration gets its own address, and the next one waits until Android agrees
 * the Wi-Fi is fine again; before that it would fire at once, over and over.
 */
internal object WifixWatch {
  private const val SIGN_IN = "wifix-sign-in"
  private const val KEEPALIVE = "wifix-keepalive"
  private const val LOOK = "wifix-look"

  /** The portal ends every session this long after the sign-in. */
  private const val SESSION_SECONDS = 8 * 3600L

  fun arm(context: Context) {
    val store = WifixStore(context)
    disarm(context)
    if (!store.auto || store.account == null) return
    store.listener += 1
    val captiveWifi = NetworkRequest.Builder()
      .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
      .addCapability(NetworkCapabilities.NET_CAPABILITY_CAPTIVE_PORTAL)
      .build()
    manager(context).registerNetworkCallback(captiveWifi, intent(context, store.listener))
    store.trace("waiting for Android to find a sign-in page, listener ${store.listener}")
  }

  fun disarm(context: Context) {
    val pending = intent(context, WifixStore(context).listener)
    runCatching { manager(context).unregisterNetworkCallback(pending) }
    pending.cancel()
  }

  /** Safe to repeat. The update also gives the look a new system job if it ever lost its own. */
  fun start(context: Context, by: By) {
    if (!WifixStore(context).auto) return
    val look = PeriodicWorkRequestBuilder<LookWork>(15, TimeUnit.MINUTES)
      .setInitialDelay(15, TimeUnit.MINUTES).build()
    WorkManager.getInstance(context).enqueueUniquePeriodicWork(LOOK, ExistingPeriodicWorkPolicy.UPDATE, look)
    wake(context, by)
  }

  fun stop(context: Context) {
    disarm(context)
    WorkManager.getInstance(context).apply { listOf(SIGN_IN, KEEPALIVE, LOOK).forEach(::cancelUniqueWork) }
  }

  /** Looks at Wi-Fi now, signs in when needed, and arms again. */
  fun wake(context: Context, by: By) {
    if (!WifixStore(context).auto) return
    WifixStore(context).trace("woken by ${by.code}")
    val work = OneTimeWorkRequestBuilder<SignInWork>()
      .setInputData(workDataOf(SignInWork.BY to by.name))
      // Before Android 12 this would need a notification.
      .apply { if (Build.VERSION.SDK_INT >= 31) setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST) }
      .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10, TimeUnit.SECONDS)
      .build()
    WorkManager.getInstance(context).enqueueUniqueWork(SIGN_IN, ExistingWorkPolicy.REPLACE, work)
  }

  /** Opens the keepalive page well before its countdown ends, and right after the session's last second. */
  fun scheduleKeepalive(context: Context, countdownSeconds: Long?) {
    val works = WorkManager.getInstance(context)
    if (countdownSeconds == null || !WifixStore(context).auto) {
      works.cancelUniqueWork(KEEPALIVE)
      return
    }
    val age = (System.currentTimeMillis() - WifixStore(context).signedInAt) / 1000
    val left = (SESSION_SECONDS + 5 - age).takeIf { it > 0 } ?: Long.MAX_VALUE
    val work = OneTimeWorkRequestBuilder<KeepaliveWork>()
      .setInitialDelay(minOf(countdownSeconds * 8 / 10, left), TimeUnit.SECONDS)
      .build()
    works.enqueueUniqueWork(KEEPALIVE, ExistingWorkPolicy.REPLACE, work)
  }

  private fun manager(context: Context) = context.getSystemService(ConnectivityManager::class.java)

  /** Android compares the address, not the request code. It adds the network, so this must be mutable. */
  private fun intent(context: Context, number: Int): PendingIntent = PendingIntent.getBroadcast(
    context, 0,
    Intent(context, WifixReceiver::class.java).setAction(WifixReceiver.CAPTIVE).setData(Uri.parse("wifix:$number")),
    PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0),
  )
}

/** Wakes on a captive Wi-Fi, and registers again after a restart or an app update. */
class WifixReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val store = WifixStore(context)
    val by = when (intent.action) {
      CAPTIVE -> By.PORTAL
      Intent.ACTION_BOOT_COMPLETED -> By.RESTART.also { store.forgetNetworks() }
      Intent.ACTION_MY_PACKAGE_REPLACED -> By.UPDATE
      else -> return
    }
    WifixWatch.start(context, by)
  }

  companion object {
    const val CAPTIVE = "expo.modules.wifixnetwork.CAPTIVE"
  }
}

class SignInWork(context: Context, parameters: WorkerParameters) : Worker(context, parameters) {
  override fun doWork(): Result {
    val by = By.entries.firstOrNull { it.name == inputData.getString(BY) && !it.hand } ?: By.LOOK
    var status: WifiStatus
    var looks = 0
    // The portal can end the session while Android still settles, and no event would tell.
    do status = Wifix.signIn(applicationContext, by)
    while (status.state == WifiState.ONLINE && !settled() && ++looks < 4 && !isStopped)
    if (isStopped) return Result.success()
    return when {
      status.state == WifiState.NO_WIFI || status.state == WifiState.ONLINE && settled() -> {
        WifixWatch.arm(applicationContext)
        Result.success()
      }
      // No event tells when a VPN gets out of the way.
      status.problem == Problem.UNREACHABLE || status.problem == Problem.VPN || status.state != WifiState.CAPTIVE ->
        if (runAttemptCount < 6) Result.retry() else Result.success()
      // Captive on purpose, so an event would only repeat itself. The next look arms again.
      else -> Result.success()
    }
  }

  /** Android checks Wi-Fi again after a report. Until it is done it would still call the Wi-Fi captive. */
  private fun settled(): Boolean {
    repeat(30) {
      if (WifiLink.find(applicationContext)?.captive != true) return true
      if (isStopped) return false
      Thread.sleep(100)
    }
    return false
  }

  companion object {
    const val BY = "by"
  }
}

class LookWork(context: Context, parameters: WorkerParameters) : Worker(context, parameters) {
  override fun doWork(): Result {
    WifixWatch.wake(applicationContext, By.LOOK)
    return Result.success()
  }
}

class KeepaliveWork(context: Context, parameters: WorkerParameters) : Worker(context, parameters) {
  override fun doWork(): Result {
    val kept = Wifix.keepAlive(applicationContext)
    // Over half an hour of the countdown is left for this.
    if (kept == null && runAttemptCount < 5) return Result.retry()
    if (kept != true) WifixWatch.wake(applicationContext, By.SESSION_ENDED)
    return Result.success()
  }
}
