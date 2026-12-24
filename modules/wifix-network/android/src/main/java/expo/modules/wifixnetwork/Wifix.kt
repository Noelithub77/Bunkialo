package expo.modules.wifixnetwork

import android.content.Context
import java.io.IOException
import java.net.Inet4Address
import java.net.InetAddress
import java.util.concurrent.ExecutionException
import java.util.concurrent.ExecutorCompletionService
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock

internal enum class WifiState(val code: String) {
  NO_WIFI("no-wifi"),
  ONLINE("online"),
  CAPTIVE("captive"),
  NO_INTERNET("offline"),
}

internal enum class Problem(val code: String) {
  NO_ACCOUNT("no-account"),
  REJECTED("rejected"),
  UNREACHABLE("unreachable"),
  /** The portal cannot be reached past a VPN. The state still says how the Wi-Fi is. */
  VPN("vpn"),
  SIGNED_OUT("signed-out"),
  /** Online without the portal, so there is nothing to sign out of. */
  OPEN("open"),
}

/** What set a sign-in off. By hand it also lifts an earlier sign-out or refused password. */
internal enum class By(val code: String, val hand: Boolean = false) {
  APP("app", hand = true),
  TILE("tile", hand = true),
  ANDROID_SCREEN("android-screen", hand = true),
  APP_OPENED("app-opened"),
  PORTAL("portal"),
  SESSION_ENDED("session-ended"),
  LOOK("look"),
  RESTART("restart"),
  UPDATE("update"),
}

internal data class WifiStatus(val state: WifiState, val campus: Boolean, val problem: Problem? = null) {
  val canSignIn get() = state == WifiState.CAPTIVE && campus
}

/**
 * The one place that talks to the campus portal. The app, the tile, Android's sign-in screen and
 * the background work all come through here, one at a time, and each answer is a fresh request over
 * Wi-Fi rather than what Android remembers.
 */
internal object Wifix {
  private val lock = ReentrantLock()

  /** Portal addresses by Wi-Fi connection, so one lost DNS packet cannot make campus Wi-Fi look foreign. */
  @Volatile private var known: Pair<Long, InetAddress>? = null
  private val workers = Executors.newCachedThreadPool()

  /**
   * Tells an open page when an answer differs from the one before, whoever asked. Android can take
   * 40 seconds to agree that Wi-Fi works again when the phone uses private DNS.
   */
  @Volatile var onChange: (() -> Unit)? = null
  private var last: WifiState? = null

  fun check(context: Context): WifiStatus = lock.withLock {
    val link = WifiLink.find(context) ?: return WifiStatus(WifiState.NO_WIFI, false)
    val store = WifixStore(context)
    val status = look(link, store)
    if (status.canSignIn && store.rejected) status.copy(problem = Problem.REJECTED) else status
  }

  fun signIn(context: Context, by: By): WifiStatus {
    val status = lock.withLock { signInNow(context, by) }
    if (by.hand) WifixWatch.wake(context, by)
    return status
  }

  private fun signInNow(context: Context, by: By): WifiStatus {
    val store = WifixStore(context)
    val link = WifiLink.find(context) ?: return WifiStatus(WifiState.NO_WIFI, false)
    if (by.hand) {
      store.signedOutOf = 0
      store.rejected = false
    }
    val before = look(link, store)
    if (!before.canSignIn) return before
    if (store.signedOutOf == link.id) return before.copy(problem = Problem.SIGNED_OUT)
    if (store.rejected) return before.copy(problem = Problem.REJECTED)
    val account = store.account ?: return before.copy(problem = Problem.NO_ACCOUNT)

    val accepted = try {
      val page = portal(store, link, PortalPages.LOGIN)
      val fields = PortalPages.loginFields(page.body) ?: throw IOException("The sign-in page has no form")
      // The portal takes about 7 seconds to refuse a password.
      val answer = portal(
        store, link, "/", timeoutMs = 20_000,
        form = PortalPages.form(fields + mapOf("username" to account.username, "password" to account.password)),
      )
      when (val result = PortalPages.login(answer.status, answer.location, answer.body)) {
        is PortalPages.Login.Accepted -> result
        PortalPages.Login.Rejected -> {
          store.rejected = true
          store.record("refused", by)
          return before.copy(problem = Problem.REJECTED)
        }
        PortalPages.Login.Unclear -> throw IOException("Unexpected answer to the sign-in, HTTP ${answer.status}")
      }
    } catch (error: IOException) {
      return before.copy(problem = failed("sign-in-failed", link, store, error, by))
    }

    store.signedInAt = System.currentTimeMillis()
    val session = workers.submit<Session?> { accepted.keepalive?.let { path -> runCatching { openKeepalive(store, link, path) }.getOrNull() } }
    var after = look(link, store)
    for (waitMs in listOf(500L, 1000L, 2000L)) {
      if (after.state == WifiState.ONLINE) break
      Thread.sleep(waitMs)
      after = look(link, store)
    }
    remember(context, store, link, session.get())
    store.record(if (after.state == WifiState.ONLINE) "signed-in" else "signed-in-offline", by)
    if (after.state == WifiState.ONLINE) SignInNotice.tell(context, store, by)
    return after
  }

  fun signOut(context: Context): WifiStatus = lock.withLock {
    val store = WifixStore(context)
    val link = WifiLink.find(context) ?: return WifiStatus(WifiState.NO_WIFI, false)
    val before = look(link, store)
    if (before.state != WifiState.ONLINE || !before.campus) return before
    // Set first: the sign-out itself wakes auto reconnect.
    store.signedOutOf = link.id
    try {
      portal(store, link, PortalPages.LOGOUT)
    } catch (error: IOException) {
      store.signedOutOf = 0
      return before.copy(problem = failed("sign-out-failed", link, store, error))
    }
    var after = look(link, store)
    if (after.state == WifiState.ONLINE) {
      Thread.sleep(1000)
      after = look(link, store)
    }
    if (after.state == WifiState.ONLINE) {
      store.signedOutOf = 0
      if (store.keepaliveOn == link.id) {
        store.record("still-signed-in")
        return after
      }
      store.openOn = link.id
      store.record("open")
      return after.copy(problem = Problem.OPEN)
    }
    remember(context, store, link, null)
    store.record("signed-out")
    SignInNotice.clear(context)
    after
  }

  /** Opens the keepalive page before its countdown ends. False when the session is gone, null without an answer. */
  fun keepAlive(context: Context): Boolean? = lock.withLock {
    val store = WifixStore(context)
    val path = store.keepalive ?: return false
    val link = WifiLink.find(context)?.takeIf { it.id == store.keepaliveOn } ?: return false
    val session = try {
      openKeepalive(store, link, path)
    } catch (_: IOException) {
      return null
    }
    if (session == null) store.trace("the keepalive page is gone")
    remember(context, store, link, session)
    if (session != null) store.record("extended", minutes = session.seconds / 60)
    session != null
  }

  private class Session(val path: String, val seconds: Long)

  private fun openKeepalive(store: WifixStore, link: WifiLink, path: String): Session? {
    val body = portal(store, link, path).body
    return PortalPages.countdown(body)?.let { Session(PortalPages.keepalive(body) ?: path, it) }
  }

  private fun remember(context: Context, store: WifixStore, link: WifiLink, session: Session?) {
    store.keepalive = session?.path
    store.keepaliveOn = if (session == null) 0 else link.id
    WifixWatch.scheduleKeepalive(context, session?.seconds)
  }

  /**
   * Asks for the portal's address and the internet together. The second internet host is a spare
   * that starts only when the first is slow, and the first clear answer counts.
   */
  private fun look(link: WifiLink, store: WifixStore): WifiStatus {
    val started = System.nanoTime()
    var answer = ask(link, store)
    for (again in 1..5) {
      // A VPN over mobile data stays in the way. Without one, Wi-Fi opens up in a moment.
      if (answer != null || link.behindVpn) break
      Thread.sleep(300)
      answer = ask(link, store)
    }
    val status = answer ?: shut(link, store)
    store.trace(
      "look in ${(System.nanoTime() - started) / 1_000_000} ms: ${status.state.code}, ${status.problem?.code}, campus ${status.campus}, route ${link.route}, portal ${known?.second?.hostAddress}, " +
        "Wi-Fi ${link.id}, Android says validated ${link.validated}, captive ${link.captive}",
    )
    if (status.state != last) onChange?.invoke()
    last = status.state
    if (store.openOn != link.id) return status
    if (status.state == WifiState.CAPTIVE) store.openOn = 0
    return if (status.state == WifiState.ONLINE) status.copy(problem = Problem.OPEN) else status
  }

  private fun failed(event: String, link: WifiLink, store: WifixStore, error: IOException, by: By? = null): Problem {
    val vpn = link.route != Route.DIRECT
    store.record(if (vpn) "vpn" else event, by, describe(error))
    return if (vpn) Problem.VPN else Problem.UNREACHABLE
  }

  /** Nothing gets through, so only Android can tell how this Wi-Fi is. Its own check looks past a VPN. */
  private fun shut(link: WifiLink, store: WifixStore): WifiStatus {
    val state = if (link.captive) WifiState.CAPTIVE else if (link.validated) WifiState.ONLINE else WifiState.NO_INTERNET
    if (state != WifiState.ONLINE) store.record("vpn")
    return WifiStatus(state, false, Problem.VPN)
  }

  /** Null while Android does not let apps on this Wi-Fi, as for a moment after it connects. */
  private fun ask(link: WifiLink, store: WifixStore): WifiStatus? {
    val route = link.route
    if (route == Route.SHUT) return null
    val portal = workers.submit<Boolean> { reachesPortal(link, route) }
    val answers = ExecutorCompletionService<PortalPages.Probe>(workers)
    val probes = PROBES.mapIndexed { index, host -> answers.submit { probe(link, host, index * SPARE_AFTER_MS) } }
    var failure: Throwable? = null
    // With a sign-in to do, a VPN that does not answer soon has no connection of its own.
    val deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(if (route == Route.VPN && link.captive) 1500 else 2 * LOOK_MS)
    try {
      repeat(PROBES.size) {
        try {
          val probe = (answers.poll(deadline - System.nanoTime(), TimeUnit.NANOSECONDS) ?: return@repeat).get()
          val online = probe == PortalPages.Probe.ONLINE
          link.report(online)
          // Behind a VPN the portal must answer, because knowing its address is no way to it.
          val campus = route == Route.DIRECT && probe == PortalPages.Probe.CAMPUS || portal.get()
          val hidden = route == Route.VPN && !campus && probe != PortalPages.Probe.OTHER_PORTAL
          return WifiStatus(if (online) WifiState.ONLINE else WifiState.CAPTIVE, campus, Problem.VPN.takeIf { hidden })
        } catch (error: ExecutionException) {
          failure = error.cause
        }
      }
    } finally {
      probes.forEach { it.cancel(true) }
    }
    // Wi-Fi went away while it was asked.
    if (link.capabilities == null) return WifiStatus(WifiState.NO_WIFI, false)
    if (WifiLink.refused(failure)) return null
    // Android then checks again by itself, and past a VPN.
    link.report(false)
    val campus = portal.get()
    // A slow network hides the way to the portal from this look, and Android has already found it.
    if (campus && link.captive) return WifiStatus(WifiState.CAPTIVE, true)
    if (route == Route.VPN) {
      store.record("vpn", detail = failure?.let(::describe) ?: "No answer")
      return WifiStatus(if (link.captive) WifiState.CAPTIVE else WifiState.NO_INTERNET, false, Problem.VPN)
    }
    store.record("no-internet", detail = failure?.let(::describe) ?: "No answer")
    return WifiStatus(WifiState.NO_INTERNET, campus)
  }

  private fun reachesPortal(link: WifiLink, route: Route): Boolean {
    if (route == Route.DIRECT) return portalAddress(link) != null
    val address = portalAddress(link, PAST_VPN_WAITS_MS) ?: return false
    return link.reaches(address, PortalPages.PORT, 1000)
  }

  private fun probe(link: WifiLink, host: String, delayMs: Long): PortalPages.Probe {
    Thread.sleep(delayMs)
    val address = (if (link.route == Route.VPN) resolvePastVpn(link, host) else link.resolve(host)).firstOrNull() ?: throw IOException("$host was not found")
    val reply = link.request(host, address, 80, "/generate_204", secure = false, timeoutMs = LOOK_MS.toInt())
    return PortalPages.probe(reply.status, reply.location, reply.body)
  }

  /**
   * The Wi-Fi's own DNS server comes first, because a Wi-Fi that waits for a sign-in blocks the
   * private DNS that Android would ask. A VPN can hide that server, and then has its own.
   */
  private fun resolvePastVpn(link: WifiLink, host: String): List<InetAddress> {
    val addresses = try {
      link.resolve(host, PAST_VPN_WAITS_MS)
    } catch (error: IOException) {
      if (WifiLink.refused(error)) throw error
      emptyList()
    }
    return addresses.ifEmpty { InetAddress.getAllByName(host).filterIsInstance<Inet4Address>() }
  }

  private fun portalAddress(link: WifiLink, waitsMs: List<Int> = listOf(250, 500, 1000, 1500)): InetAddress? {
    known?.takeIf { it.first == link.id }?.let { return it.second }
    val address = try {
      link.resolve(PortalPages.HOST, waitsMs).firstOrNull()
    } catch (_: IOException) {
      null
    }
    return address?.also { known = link.id to it }
  }

  private fun portal(store: WifixStore, link: WifiLink, path: String, form: String? = null, timeoutMs: Int = 8000): Reply {
    val address = portalAddress(link) ?: throw IOException("The campus portal's address was not found")
    val started = System.nanoTime()
    fun note(result: String) =
      store.trace("portal ${if (form == null) "GET" else "POST"} ${path.substringBefore('?')} in ${(System.nanoTime() - started) / 1_000_000} ms: $result")
    return try {
      link.request(PortalPages.HOST, address, PortalPages.PORT, path, secure = true, form, timeoutMs)
        .also { note("HTTP ${it.status}, ${it.body.length} characters") }
    } catch (error: IOException) {
      note(describe(error))
      throw error
    }
  }

  private fun describe(error: Throwable) = "${error.javaClass.simpleName}: ${error.message}".take(200)

  private const val LOOK_MS = 4000L
  private const val SPARE_AFTER_MS = 300L
  private val PAST_VPN_WAITS_MS = listOf(250, 500)
  private val PROBES = listOf("connectivitycheck.gstatic.com", "cp.cloudflare.com")
}
