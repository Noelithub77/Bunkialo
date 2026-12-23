package expo.modules.wifixnetwork

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class WifixNetworkModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React application context is unavailable" }

  override fun definition() = ModuleDefinition {
    Name("WifixNetwork")
    Events(WIFI_CHANGE)

    AsyncFunction("check") Coroutine { -> io { Wifix.check(context).toMap() } }

    AsyncFunction("signIn") Coroutine { byHand: Boolean -> io { Wifix.signIn(context, byHand).toMap() } }

    AsyncFunction("signOut") Coroutine { -> io { Wifix.signOut(context).toMap() } }

    AsyncFunction("configure") Coroutine { username: String?, password: String?, auto: Boolean ->
      io { configure(username, password, auto) }
    }

    AsyncFunction("takeLog") Coroutine { -> io { WifixStore(context).takeLog() } }

    OnStartObserving(WIFI_CHANGE) { observe() }
    OnStopObserving(WIFI_CHANGE) { stopObserving() }
    OnDestroy { stopObserving() }
  }

  private fun configure(username: String?, password: String?, auto: Boolean) {
    val store = WifixStore(context)
    val account = if (username != null && password != null) Account(username, password) else null
    val saved = store.account
    if (saved?.username != account?.username || saved?.password != account?.password) {
      store.account = account
      store.rejected = false
    }
    store.auto = auto && account != null
    PortalSignInActivity.setEnabled(context, account != null)
    if (store.auto) WifixWatch.start(context) else WifixWatch.stop(context)
  }

  private var callback: ConnectivityManager.NetworkCallback? = null

  /** Tells an open page to look again when Wi-Fi comes, goes, or changes between captive and fine. */
  private fun observe() {
    stopObserving()
    val request = NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).build()
    val watcher = object : ConnectivityManager.NetworkCallback() {
      private var last: String? = null

      private fun changed(state: String) {
        if (state != last) sendEvent(WIFI_CHANGE)
        last = state
      }

      override fun onLost(network: Network) = changed("lost")

      override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) = changed(
        "${network.networkHandle} ${capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)} " +
          "${capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_CAPTIVE_PORTAL)}",
      )
    }
    context.getSystemService(ConnectivityManager::class.java).registerNetworkCallback(request, watcher)
    callback = watcher
    Wifix.onChange = { sendEvent(WIFI_CHANGE) }
  }

  private fun stopObserving() {
    val watcher = callback ?: return
    callback = null
    Wifix.onChange = null
    runCatching { appContext.reactContext?.getSystemService(ConnectivityManager::class.java)?.unregisterNetworkCallback(watcher) }
  }

  private suspend fun <T> io(block: () -> T): T = withContext(Dispatchers.IO) { block() }

  private fun WifiStatus.toMap() = mapOf("state" to state.code, "campus" to campus, "problem" to problem?.code)

  private companion object {
    const val WIFI_CHANGE = "onWifiChange"
  }
}
