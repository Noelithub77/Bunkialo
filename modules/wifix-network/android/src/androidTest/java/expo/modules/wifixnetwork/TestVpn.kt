package expo.modules.wifixnetwork

import android.app.Activity
import android.content.Intent
import android.net.VpnService
import android.os.Bundle
import android.os.ParcelFileDescriptor

/**
 * A VPN for the test app alone. It takes the given addresses and carries them nowhere, like one
 * that cannot connect.
 */
class TestVpn : VpnService() {
  private var tunnel: ParcelFileDescriptor? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    tunnel?.close()
    tunnel = null
    val takes = intent?.getStringExtra(TAKES)
    if (takes == null) {
      stopSelf()
    } else {
      val (address, bits) = takes.split('/')
      tunnel = Builder().addAddress("10.9.0.2", 32).addRoute(address, bits.toInt()).addAllowedApplication(TEST_APP)
        .apply { if (intent.getBooleanExtra(BYPASS, false)) allowBypass() }
        .establish()
    }
    return START_NOT_STICKY
  }

  companion object {
    const val APP = "expo.modules.wifixnetwork.vpn"
    private const val TEST_APP = "expo.modules.wifixnetwork.test"

    const val TAKES = "takes"
    const val BYPASS = "bypass"

    const val EVERYTHING = "0.0.0.0/0"
    /** Like Tailscale, which carries only its own machines. */
    const val ITS_OWN = "100.64.0.0/10"
    /** The internet works past it, and the campus network does not. */
    const val CAMPUS = "192.168.0.0/16"
  }
}

/** Passes the shell's wish on, because only an app on the screen may start a service. */
class TestVpnSwitch : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (VpnService.prepare(this) == null) startService(Intent(this, TestVpn::class.java).putExtras(intent))
    finish()
  }
}
