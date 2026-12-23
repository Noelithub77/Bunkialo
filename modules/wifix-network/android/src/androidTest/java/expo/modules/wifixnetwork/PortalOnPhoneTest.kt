package expo.modules.wifixnetwork

import android.app.Activity
import android.app.UiAutomation
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import androidx.test.platform.app.InstrumentationRegistry
import androidx.work.WorkManager
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.util.concurrent.atomic.AtomicInteger

/**
 * WiFix against the real campus portal, without the app around it. `pnpm run test:wifix:android`
 * runs it, hands over the login and prints the times. The phone must be on campus Wi-Fi.
 */
class PortalOnPhoneTest {
  private val phone = InstrumentationRegistry.getInstrumentation()
  private val context = phone.targetContext
  private val store = WifixStore(context)
  private val rounds = InstrumentationRegistry.getArguments().getString("rounds")?.toInt() ?: 5

  @Before
  fun signedIn() {
    WifixWatch.stop(context)
    store.auto = false
    store.account = account
    shell("svc wifi enable")
    waitUntil("Wi-Fi", 20_000) { WifiLink.find(context) != null }
    val status = Wifix.signIn(context, byHand = true)
    assertEquals("The phone must be on campus Wi-Fi", WifiStatus(WifiState.ONLINE, campus = true), status)
    waitUntilTrusted()
  }

  @After
  fun leaveThePhoneOnline() {
    shell("svc data enable")
    signedIn()
  }

  @Test
  fun signsInAndOut() {
    val changes = AtomicInteger()
    Wifix.onChange = { changes.incrementAndGet() }
    repeat(rounds) {
      assertEquals(WifiState.ONLINE, timed("look, online") { Wifix.check(context) }.state)
      changes.set(0)
      assertEquals(WifiState.CAPTIVE, timed("sign out") { Wifix.signOut(context) }.state)
      assertEquals("An open page hears of the sign-out", 1, changes.get())
      assertEquals(WifiState.CAPTIVE, timed("look, sign-in needed") { Wifix.check(context) }.state)
      assertEquals(WifiState.ONLINE, timed("sign in") { Wifix.signIn(context, byHand = true) }.state)
      assertEquals("An open page hears of the sign-in", 2, changes.get())
    }
    Wifix.onChange = null
  }

  @Test
  fun leavesASignOutByHandAlone() {
    Wifix.signOut(context)
    assertEquals(Problem.SIGNED_OUT, Wifix.signIn(context, byHand = false).problem)
    assertEquals(WifiState.CAPTIVE, Wifix.check(context).state)
  }

  /** One wrong try a run. More could lock the account. */
  @Test
  fun neverRepeatsARefusedPassword() {
    Wifix.signOut(context)
    store.account = Account(account.username, "not-the-password")
    assertEquals(Problem.REJECTED, timed("wrong password refused") { Wifix.signIn(context, byHand = true) }.problem)
    val before = SystemClock.elapsedRealtime()
    assertEquals(Problem.REJECTED, Wifix.signIn(context, byHand = false).problem)
    assertTrue("The portal was asked again", SystemClock.elapsedRealtime() - before < 3000)
    assertEquals("A later look still says why", Problem.REJECTED, Wifix.check(context).problem)
  }

  @Test
  fun reconnectsWhenAndroidFindsThePortal() = withAutoReconnect {
    repeat(rounds) {
      armed()
      endSession()
      val signedInAt = store.signedInAt
      WifiLink.find(context)?.report(false)
      waitUntil("Android to notice", 90_000) { WifiLink.find(context)?.captive == true || store.signedInAt != signedInAt }
      timed("Android noticed the portal") { waitUntil("the sign-in", 20_000) { store.signedInAt != signedInAt } }
    }
  }

  @Test
  fun reconnectsAfterJoiningWifi() = withAutoReconnect {
    for (mobileData in listOf(true, false)) {
      shell("svc data ${if (mobileData) "enable" else "disable"}")
      val name = "joined Wi-Fi, mobile data ${if (mobileData) "on" else "off"}"
      repeat(2) {
        armed()
        endSession()
        shell("svc wifi disable")
        waitUntil("Wi-Fi to go", 10_000) { WifiLink.find(context) == null }
        assertEquals(WifiState.NO_WIFI, Wifix.check(context).state)
        val signedInAt = store.signedInAt
        val joined = whenJoined()
        shell("svc wifi enable")
        waitUntil("the sign-in", 30_000) { store.signedInAt != signedInAt }
        report(name, SystemClock.elapsedRealtime() - joined())
      }
    }
  }

  @Test
  fun signsInFromAndroidsScreen() {
    PortalSignInActivity.setEnabled(context, true)
    assertEquals(WifiState.CAPTIVE, Wifix.signOut(context).state)
    val signedInAt = store.signedInAt
    lateinit var screen: Activity
    timed("Android's sign-in screen") {
      screen = phone.startActivitySync(
        Intent(context, PortalSignInActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
      waitUntil("the sign-in", 10_000) { store.signedInAt != signedInAt }
    }
    waitUntil("the screen to close", 5000) { screen.isFinishing || screen.isDestroyed }
  }

  private fun withAutoReconnect(test: () -> Unit) {
    store.auto = true
    WifixWatch.start(context)
    test()
  }

  /** With private DNS on the phone, Android can take 40 seconds over its own check. */
  private fun waitUntilTrusted() = waitUntil("Android to trust Wi-Fi", 90_000) { WifiLink.find(context)?.validated == true }

  private fun armed() {
    val listener = store.listener
    waitUntilTrusted()
    WifixWatch.wake(context)
    waitUntil("the listener", 30_000) { store.listener != listener && !working() }
  }

  private fun working() = WorkManager.getInstance(context).getWorkInfosForUniqueWork("wifix-sign-in").get().any { !it.state.isFinished }

  /** Behind WiFix's back, as the portal does it. */
  private fun endSession() {
    val link = checkNotNull(WifiLink.find(context))
    val portal = link.resolve(PortalPages.HOST).first()
    link.request(PortalPages.HOST, portal, PortalPages.PORT, PortalPages.LOGOUT, secure = true)
  }

  private fun whenJoined(): () -> Long {
    var at = 0L
    val manager = context.getSystemService(ConnectivityManager::class.java)
    val callback = object : ConnectivityManager.NetworkCallback() {
      override fun onAvailable(network: Network) {
        if (at == 0L) at = SystemClock.elapsedRealtime()
      }
    }
    manager.registerNetworkCallback(
      NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).build(), callback,
    )
    return {
      manager.unregisterNetworkCallback(callback)
      at
    }
  }

  private fun <T> timed(name: String, action: () -> T): T {
    val start = SystemClock.elapsedRealtime()
    return action().also { report(name, SystemClock.elapsedRealtime() - start) }
  }

  private fun report(name: String, ms: Long) = phone.sendStatus(0, Bundle().apply { putString("took", "$ms $name") })

  private fun waitUntil(what: String, timeoutMs: Long, done: () -> Boolean) {
    val end = SystemClock.elapsedRealtime() + timeoutMs
    while (!done()) {
      if (SystemClock.elapsedRealtime() > end) {
        throw AssertionError("Waited ${timeoutMs / 1000} s for $what. The WiFix log says:\n${store.takeLog().replace("},{", "}\n{")}")
      }
      Thread.sleep(10)
    }
  }

  private fun shell(command: String) {
    val automation = phone.getUiAutomation(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES)
    ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand(command)).use { it.readBytes() }
  }

  private companion object {
    /** Read once and deleted, so an unplugged phone does not keep it. */
    val account by lazy {
      val file = File(InstrumentationRegistry.getInstrumentation().targetContext.filesDir, "login")
      val login = JSONObject(file.readText())
      file.delete()
      Account(login.getString("username"), login.getString("password"))
    }
  }
}
