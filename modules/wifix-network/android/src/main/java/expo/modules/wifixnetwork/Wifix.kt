package expo.modules.wifixnetwork

import android.content.Context
import android.system.ErrnoException
import android.system.OsConstants
import java.io.IOException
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
  VPN("vpn"),
  SIGNED_OUT("signed-out"),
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

  /** By hand it also lifts an earlier sign-out or refused password. */
  fun signIn(context: Context, byHand: Boolean): WifiStatus {
    val status = lock.withLock { signInNow(context, byHand) }
    if (byHand) WifixWatch.wake(context)
    return status
  }

  private fun signInNow(context: Context, byHand: Boolean): WifiStatus {
    val store = WifixStore(context)
    val link = WifiLink.find(context) ?: return WifiStatus(WifiState.NO_WIFI, false)
    if (byHand) {
      store.signedOutOf = 0
      store.rejected = false
    }
    val before = look(link, store)
    if (!before.canSignIn) return before
    if (store.signedOutOf == link.id) return before.copy(problem = Problem.SIGNED_OUT)
    if (store.rejected) return before.copy(problem = Problem.REJECTED)
    val account = store.account ?: return before.copy(problem = Problem.NO_ACCOUNT)
    val started = System.nanoTime()

    val accepted = try {
      val page = portal(link, PortalPages.LOGIN)
      val fields = PortalPages.loginFields(page.body) ?: throw IOException("The sign-in page has no form")
      // The portal takes about 7 seconds to refuse a password.
      val answer = portal(
        link, "/", timeoutMs = 20_000,
        form = PortalPages.form(fields + mapOf("username" to account.username, "password" to account.password)),
      )
      when (val result = PortalPages.login(answer.status, answer.location, answer.body)) {
        is PortalPages.Login.Accepted -> result
        PortalPages.Login.Rejected -> {
          store.rejected = true
          store.log("The portal did not accept the username or password", "error")
          return before.copy(problem = Problem.REJECTED)
        }
        PortalPages.Login.Unclear -> throw IOException("Unexpected answer to the sign-in, HTTP ${answer.status}")
      }
    } catch (error: IOException) {
      store.log("Sign-in failed: ${describe(error)}", "error")
      return before.copy(problem = Problem.UNREACHABLE)
    }

    store.signedInAt = System.currentTimeMillis()
    val session = workers.submit<Session?> { accepted.keepalive?.let { path -> openKeepalive(link, path) } }
    var after = look(link, store)
    for (waitMs in listOf(500L, 1000L, 2000L)) {
      if (after.state == WifiState.ONLINE) break
      Thread.sleep(waitMs)
      after = look(link, store)
    }
    remember(context, store, link, session.get())
    if (after.state == WifiState.ONLINE) store.log("Signed in to campus Wi-Fi in ${(System.nanoTime() - started) / 1_000_000} ms", "success")
    else store.log("The portal accepted the sign-in, but the internet does not answer yet", "error")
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
      portal(link, PortalPages.LOGOUT)
    } catch (error: IOException) {
      store.signedOutOf = 0
      store.log("Sign-out failed: ${describe(error)}", "error")
      return before.copy(problem = Problem.UNREACHABLE)
    }
    val after = look(link, store)
    if (after.state == WifiState.ONLINE) {
      store.signedOutOf = 0
      store.log("The portal took the sign-out, but the internet still works", "error")
      return after.copy(problem = Problem.UNREACHABLE)
    }
    remember(context, store, link, null)
    store.log("Signed out of campus Wi-Fi", "success")
    after
  }

  /** Opens the keepalive page before its countdown ends. False when the session is gone. */
  fun keepAlive(context: Context): Boolean = lock.withLock {
    val store = WifixStore(context)
    val path = store.keepalive ?: return false
    val link = WifiLink.find(context)?.takeIf { it.id == store.keepaliveOn } ?: return false
    val session = openKeepalive(link, path)
    remember(context, store, link, session)
    if (session != null) store.log("Kept the campus session going for another ${session.seconds / 60} min")
    session != null
  }

  private class Session(val path: String, val seconds: Long)

  private fun openKeepalive(link: WifiLink, path: String): Session? = try {
    val body = portal(link, path).body
    PortalPages.countdown(body)?.let { Session(PortalPages.keepalive(body) ?: path, it) }
  } catch (_: IOException) {
    null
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
    var answer = ask(link, store)
    for (again in 1..5) {
      if (answer != null) break
      Thread.sleep(300)
      answer = ask(link, store)
    }
    val status = answer ?: WifiStatus(WifiState.NO_INTERNET, false)
    if (status.state != last) onChange?.invoke()
    last = status.state
    return status
  }

  /** Null while Android does not let apps on this Wi-Fi yet, for a moment after it connects. */
  private fun ask(link: WifiLink, store: WifixStore): WifiStatus? {
    val portal = workers.submit<Boolean> { portalAddress(link) != null }
    val answers = ExecutorCompletionService<PortalPages.Probe>(workers)
    val probes = PROBES.mapIndexed { index, host -> answers.submit { probe(link, host, index * SPARE_AFTER_MS) } }
    var failure: Throwable? = null
    try {
      repeat(PROBES.size) {
        try {
          val probe = (answers.poll(LOOK_MS, TimeUnit.MILLISECONDS) ?: return@repeat).get()
          val online = probe == PortalPages.Probe.ONLINE
          link.report(online)
          val campus = probe == PortalPages.Probe.CAMPUS || portal.get()
          return WifiStatus(if (online) WifiState.ONLINE else WifiState.CAPTIVE, campus)
        } catch (error: ExecutionException) {
          failure = error.cause
        }
      }
    } finally {
      probes.forEach { it.cancel(true) }
    }
    // Wi-Fi went away while it was asked.
    if (link.capabilities == null) return WifiStatus(WifiState.NO_WIFI, false)
    val campus = portal.get()
    if (refused(failure)) {
      if (!link.behindVpn) return null
      store.log("A VPN keeps apps off Wi-Fi, so WiFix cannot look for itself", "error")
      return WifiStatus(if (link.validated) WifiState.ONLINE else WifiState.NO_INTERNET, campus, Problem.VPN)
    }
    store.log("No internet over Wi-Fi: ${failure?.let(::describe) ?: "no answer"}", "error")
    link.report(false)
    return WifiStatus(WifiState.NO_INTERNET, campus)
  }

  private fun probe(link: WifiLink, host: String, delayMs: Long): PortalPages.Probe {
    Thread.sleep(delayMs)
    val address = link.resolve(host).firstOrNull() ?: throw IOException("$host was not found")
    val reply = link.request(host, address, 80, "/generate_204", secure = false, timeoutMs = LOOK_MS.toInt())
    return PortalPages.probe(reply.status, reply.location, reply.body)
  }

  private fun portalAddress(link: WifiLink): InetAddress? {
    known?.takeIf { it.first == link.id }?.let { return it.second }
    val address = try {
      link.resolve(PortalPages.HOST).firstOrNull()
    } catch (_: IOException) {
      null
    }
    return address?.also { known = link.id to it }
  }

  private fun portal(link: WifiLink, path: String, form: String? = null, timeoutMs: Int = 8000): Reply {
    val address = portalAddress(link) ?: throw IOException("The campus portal's address was not found")
    return link.request(PortalPages.HOST, address, PortalPages.PORT, path, secure = true, form, timeoutMs)
  }

  private fun refused(error: Throwable?): Boolean =
    generateSequence(error) { it.cause }.any { it is ErrnoException && it.errno == OsConstants.EPERM } ||
      error?.message?.contains("EPERM") == true

  private fun describe(error: Throwable) = "${error.javaClass.simpleName}: ${error.message}".take(200)

  private const val LOOK_MS = 4000L
  private const val SPARE_AFTER_MS = 300L
  private val PROBES = listOf("connectivitycheck.gstatic.com", "cp.cloudflare.com")
}
