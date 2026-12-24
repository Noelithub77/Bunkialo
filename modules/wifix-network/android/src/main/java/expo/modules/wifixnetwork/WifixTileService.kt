package expo.modules.wifixnetwork

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import kotlin.concurrent.thread

/** A quick settings tile that shows whether campus Wi-Fi works and signs in without opening the app. */
class WifixTileService : TileService() {
  @Volatile private var signingIn = false

  override fun onStartListening() {
    if (signingIn) return
    val link = WifiLink.find(this)
    show(if (link == null) "Not connected" else if (link.validated) "Online" else "Checking…", link?.validated == true)
    if (link != null) thread { Wifix.check(this).let { if (!signingIn) show(it) } }
  }

  override fun onClick() {
    if (WifixStore(this).account == null) return open()
    if (signingIn) return
    signingIn = true
    show("Checking…", false)
    thread {
      // The tile can still show an older answer, so a tap never goes by what it says.
      val before = Wifix.check(this)
      if (before.canSignIn) show("Signing in…", false)
      val status = if (before.canSignIn) Wifix.signIn(this, By.TILE) else before
      signingIn = false
      show(status)
      if (before.state == WifiState.ONLINE) Handler(Looper.getMainLooper()).post { open() }
    }
  }

  private fun open() = if (isLocked) unlockAndRun(::openWifix) else openWifix()

  private fun show(status: WifiStatus) = show(
    when {
      status.state == WifiState.ONLINE -> "Online"
      status.state == WifiState.NO_WIFI -> "Not connected"
      status.problem == Problem.VPN -> "Turn off your VPN"
      status.problem == Problem.REJECTED -> "Wrong password"
      status.problem == Problem.UNREACHABLE -> "Try again"
      status.canSignIn -> "Tap to sign in"
      status.state == WifiState.CAPTIVE -> "Not campus Wi-Fi"
      else -> "No internet"
    },
    status.state == WifiState.ONLINE,
  )

  private fun show(subtitle: String, online: Boolean) {
    val tile = qsTile ?: return
    tile.state = if (online) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
    if (Build.VERSION.SDK_INT >= 29) tile.subtitle = subtitle
    tile.updateTile()
  }

  @SuppressLint("StartActivityAndCollapseDeprecated")
  private fun openWifix() {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("bunkialo://wifix"))
      .setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    if (Build.VERSION.SDK_INT >= 34) {
      startActivityAndCollapse(
        PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE),
      )
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(intent)
    }
  }
}
