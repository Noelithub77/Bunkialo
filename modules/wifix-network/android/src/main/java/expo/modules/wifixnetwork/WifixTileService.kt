package expo.modules.wifixnetwork

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/** A quick settings tile that shows whether WiFi works and opens WiFix to sign in. */
class WifixTileService : TileService() {
  override fun onStartListening() {
    val tile = qsTile ?: return
    val wifi = wifi()
    val online = wifi?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true
    tile.state = if (online) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
    if (Build.VERSION.SDK_INT >= 29) {
      tile.subtitle = if (wifi == null) "Not connected" else if (online) "Online" else "Tap to sign in"
    }
    tile.updateTile()
  }

  /** A captive portal leaves mobile data as the default network, so WiFi is looked up by itself. */
  @Suppress("DEPRECATION")
  private fun wifi(): NetworkCapabilities? {
    val manager = getSystemService(ConnectivityManager::class.java)
    return manager.allNetworks.firstNotNullOfOrNull { network ->
      manager.getNetworkCapabilities(network)?.takeIf { it.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) }
    }
  }

  override fun onClick() {
    if (isLocked) unlockAndRun(::openWifix) else openWifix()
  }

  @SuppressLint("StartActivityAndCollapseDeprecated")
  private fun openWifix() {
    // The time makes each tap a new request, so tapping again signs in again.
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("bunkialo://wifix?connect=${System.currentTimeMillis()}"))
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
