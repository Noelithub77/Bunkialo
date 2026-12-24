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
import android.provider.Settings
import androidx.test.platform.app.InstrumentationRegistry
import androidx.work.WorkManager
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.net.InetAddress
import java.security.KeyStore
import java.security.cert.CertificateFactory
import java.util.concurrent.atomic.AtomicInteger
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManagerFactory

/**
 * WiFix against the campus portal, without the app around it. `pnpm run test:wifix:android` runs
 * it, hands over the login and prints the times. A phone must be on campus Wi-Fi that asks for a
 * sign-in, as in the hostels. Elsewhere only `saysWhenWifiNeedsNoSignIn` has something to test. An
 * emulator gets a stand-in for the portal and needs no campus.
 */
class PortalOnPhoneTest {
  private val phone = InstrumentationRegistry.getInstrumentation()
  private val context = phone.targetContext
  private val store = WifixStore(context)
  private val manager = context.getSystemService(ConnectivityManager::class.java)
  private val rounds = InstrumentationRegistry.getArguments().getString("rounds")?.toInt() ?: 5

  @Before
  fun signedIn() {
    vpn(null)
    trustFakePortal()
    WifixWatch.stop(context)
    store.auto = false
    store.account = account
    shell("svc wifi enable")
    waitUntil("Wi-Fi", 20_000) { WifiLink.find(context) != null }
    store.openOn = 0
    val status = Wifix.signIn(context, By.APP)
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
      assertEquals(WifiState.CAPTIVE, timed("sign out") { signOut() }.state)
      assertEquals("An open page hears of the sign-out", 1, changes.get())
      assertEquals(WifiState.CAPTIVE, timed("look, sign-in needed") { Wifix.check(context) }.state)
      assertEquals(WifiState.ONLINE, timed("sign in") { Wifix.signIn(context, By.APP) }.state)
      assertEquals("An open page hears of the sign-in", 2, changes.get())
    }
    Wifix.onChange = null
  }

  @Test
  fun leavesASignOutByHandAlone() {
    signOut()
    assertEquals(Problem.SIGNED_OUT, Wifix.signIn(context, By.LOOK).problem)
    assertEquals(WifiState.CAPTIVE, Wifix.check(context).state)
  }

  @Test
  fun saysWhenWifiNeedsNoSignIn() {
    val route = checkNotNull(WifiLink.find(context)).route
    timed("look, online, route $route") { Wifix.check(context) }
    val after = timed("sign out where nobody signs in, route $route") { Wifix.signOut(context) }
    assumeTrue("This Wi-Fi asks for a sign-in", after.state == WifiState.ONLINE)
    assertEquals(Problem.OPEN, after.problem)
    assertEquals("A later look still knows", Problem.OPEN, Wifix.check(context).problem)
    assertTrue(store.takeEvents().contains("\"event\":\"open\""))
  }

  /** One wrong try a run. More could lock the account. */
  @Test
  fun neverRepeatsARefusedPassword() {
    signOut()
    store.account = Account(account.username, "not-the-password")
    assertEquals(Problem.REJECTED, timed("wrong password refused") { Wifix.signIn(context, By.APP) }.problem)
    val before = SystemClock.elapsedRealtime()
    assertEquals(Problem.REJECTED, Wifix.signIn(context, By.LOOK).problem)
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

  /** Android refuses to tie a request to Wi-Fi here, although the VPN has no interest in the portal. */
  @Test
  fun signsInAndOutPastAVpnThatLeavesCampusAlone() = withoutMobileData {
    vpn(TestVpn.ITS_OWN)
    repeat(rounds) {
      assertEquals(WifiStatus(WifiState.ONLINE, campus = true), timed("VPN, look, online") { Wifix.check(context) })
      assertEquals(WifiStatus(WifiState.CAPTIVE, campus = true), timed("VPN, sign out") { signOut() })
      assertEquals(WifiStatus(WifiState.ONLINE, campus = true), timed("VPN, sign in") { Wifix.signIn(context, By.APP) })
    }
  }

  /** A Wi-Fi that waits for a sign-in blocks the private DNS server, and past a VPN Android asks only that one. */
  @Test
  fun seesPastAVpnWhilePrivateDnsIsBlocked() = withoutMobileData {
    if (WifiLink.find(context)?.behindVpn != true) vpn(TestVpn.ITS_OWN)
    assumeTrue("This VPN lets apps onto Wi-Fi", WifiLink.find(context)?.route == Route.VPN)
    withDeadPrivateDns {
      val online = WifiStatus(WifiState.ONLINE, campus = true)
      assertEquals(online, timed("VPN, private DNS blocked, look") { Wifix.check(context) })
      assertEquals(WifiStatus(WifiState.CAPTIVE, campus = true), timed("VPN, private DNS blocked, sign out") { signOut() })
      assertEquals(online, timed("VPN, private DNS blocked, sign in") { Wifix.signIn(context, By.APP) })
    }
  }

  @Test
  fun aVpnThatHidesOnlyThePortalIsNoTrouble() = withoutMobileData {
    vpn(TestVpn.CAMPUS)
    assertEquals(WifiStatus(WifiState.ONLINE, campus = false, Problem.VPN), timed("VPN hides the portal, look") { Wifix.check(context) })
    assertEquals("A sign-out cannot work", WifiStatus(WifiState.ONLINE, campus = false, Problem.VPN), Wifix.signOut(context))
    vpn(null)
    assertEquals(WifiStatus(WifiState.ONLINE, campus = true), Wifix.check(context))
  }

  @Test
  fun saysWhenAVpnIsInTheWayOfTheSignIn() {
    for (mobileData in listOf(true, false)) {
      signedIn()
      shell("svc data ${if (mobileData) "enable" else "disable"}")
      signOut()
      waitUntil("Android to find the portal", 90_000) { WifiLink.find(context)?.captive == true }
      vpn(TestVpn.EVERYTHING)
      val blocked = WifiStatus(WifiState.CAPTIVE, campus = false, Problem.VPN)
      assertEquals("Mobile data $mobileData", blocked, timed("VPN takes everything, look") { Wifix.check(context) })
      assertEquals("Mobile data $mobileData", blocked, Wifix.signIn(context, By.APP))
      vpn(null)
      assertEquals(WifiState.ONLINE, Wifix.signIn(context, By.APP).state)
    }
  }

  @Test
  fun aVpnWithoutInternetIsNotCalledAWifiProblem() = withoutMobileData {
    vpn(TestVpn.EVERYTHING)
    assertEquals(WifiStatus(WifiState.NO_INTERNET, campus = false, Problem.VPN), Wifix.check(context))
  }

  @Test
  fun goesPastAVpnThatAllowsIt() {
    vpn(TestVpn.EVERYTHING, bypass = true)
    assertEquals(WifiStatus(WifiState.CAPTIVE, campus = true), signOut())
    assertEquals(WifiStatus(WifiState.ONLINE, campus = true), Wifix.signIn(context, By.APP))
  }

  @Test
  fun reconnectsOnceAVpnIsOutOfTheWay() = withAutoReconnect {
    armed()
    endSession()
    val signedInAt = store.signedInAt
    vpn(TestVpn.EVERYTHING)
    WifiLink.find(context)?.report(false)
    waitUntil("Android to find the portal", 90_000) { WifiLink.find(context)?.captive == true }
    waitUntil("a try behind the VPN", 20_000) { store.readTrace().substringAfterLast("woken").contains("event vpn") }
    vpn(null)
    timed("VPN off, signed in") { waitUntil("the sign-in", 60_000) { store.signedInAt != signedInAt } }
  }

  @Test
  fun signsInFromAndroidsScreen() {
    PortalSignInActivity.setEnabled(context, true)
    assertEquals(WifiState.CAPTIVE, signOut().state)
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

  private fun withoutMobileData(test: () -> Unit) {
    shell("svc data disable")
    waitUntil("Wi-Fi to carry everything", 20_000) {
      manager.getNetworkCapabilities(manager.activeNetwork)?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
    }
    test()
  }

  private fun withDeadPrivateDns(test: () -> Unit) {
    val settings = listOf("private_dns_mode", "private_dns_specifier").associateWith { Settings.Global.getString(context.contentResolver, it) }
    try {
      shell("settings put global private_dns_specifier blocked.invalid")
      shell("settings put global private_dns_mode hostname")
      // Joining again forgets the addresses that Android still remembers.
      shell("svc wifi disable")
      waitUntil("Wi-Fi to go", 10_000) { WifiLink.find(context) == null }
      shell("svc wifi enable")
      waitUntil("the VPN on Wi-Fi", 20_000) { WifiLink.find(context)?.route == Route.VPN }
      waitUntil("private DNS to fail", 10_000) {
        listOf("connectivitycheck.gstatic.com", "cp.cloudflare.com").all { runCatching { InetAddress.getAllByName(it) }.isFailure }
      }
      test()
    } finally {
      settings.forEach { (name, value) -> shell(if (value == null) "settings delete global $name" else "settings put global $name $value") }
    }
  }

  private var testVpn = false

  /** Starts the test VPN or ends it. One that the phone already uses stays on, and the other tests go through it. */
  private fun vpn(takes: String?, bypass: Boolean = false) {
    val on = { manager.getNetworkCapabilities(manager.activeNetwork)?.hasTransport(NetworkCapabilities.TRANSPORT_VPN) == true }
    if (takes == null && !testVpn) return
    if (takes != null) assumeTrue("The phone's own VPN is on", !on())
    testVpn = takes != null
    val wish = if (takes == null) "" else "--es ${TestVpn.TAKES} $takes --ez ${TestVpn.BYPASS} $bypass"
    shell("am start -n ${TestVpn.APP}/${TestVpnSwitch::class.java.name} $wish")
    val came = runCatching { waitUntil("the VPN", 10_000) { on() == (takes != null) } }
    if (takes != null) assumeTrue("This phone does not let the bench allow a VPN", came.isSuccess) else came.getOrThrow()
  }

  private fun signOut() = Wifix.signOut(context).also {
    assumeTrue("This part of campus asks nobody to sign in", it.problem != Problem.OPEN)
  }

  private fun withAutoReconnect(test: () -> Unit) {
    store.auto = true
    WifixWatch.start(context, By.APP_OPENED)
    test()
  }

  /** With private DNS on the phone, Android can take 40 seconds over its own check. */
  private fun waitUntilTrusted() = waitUntil("Android to trust Wi-Fi", 90_000) { WifiLink.find(context)?.validated == true }

  private fun armed() {
    val listener = store.listener
    waitUntilTrusted()
    WifixWatch.wake(context, By.LOOK)
    waitUntil("the listener", 30_000) { store.listener != listener && !working() }
  }

  private fun working() = WorkManager.getInstance(context).getWorkInfosForUniqueWork("wifix-sign-in").get().any { !it.state.isFinished }

  /** Behind WiFix's back, as the portal does it. */
  private fun endSession() {
    val link = checkNotNull(WifiLink.find(context))
    val portal = link.resolve(PortalPages.HOST).first()
    link.request(PortalPages.HOST, portal, PortalPages.PORT, PortalPages.LOGOUT, secure = true)
    assumeTrue("This part of campus asks nobody to sign in", Wifix.check(context).state == WifiState.CAPTIVE)
  }

  private fun whenJoined(): () -> Long {
    var at = 0L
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
        throw AssertionError("Waited ${timeoutMs / 1000} s for $what. The WiFix trace says:\n${store.readTrace().takeLast(3000)}")
      }
      Thread.sleep(10)
    }
  }

  private fun shell(command: String) {
    val automation = phone.getUiAutomation(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES)
    ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand(command)).use { it.readBytes() }
  }

  private companion object {
    /** Only this test app trusts the stand-in, and only when the emulator bench brings its certificate. */
    fun trustFakePortal() {
      val file = File(InstrumentationRegistry.getInstrumentation().targetContext.filesDir, "authority.pem")
      if (!file.exists()) return
      val keys = KeyStore.getInstance(KeyStore.getDefaultType()).apply {
        load(null)
        setCertificateEntry("fake", file.inputStream().use(CertificateFactory.getInstance("X.509")::generateCertificate))
      }
      file.delete()
      val trust = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm()).apply { init(keys) }
      SSLContext.setDefault(SSLContext.getInstance("TLS").apply { init(null, trust.trustManagers, null) })
    }

    /** Read once and deleted, so an unplugged phone does not keep it. */
    val account by lazy {
      val file = File(InstrumentationRegistry.getInstrumentation().targetContext.filesDir, "login")
      val login = JSONObject(file.readText())
      file.delete()
      Account(login.getString("username"), login.getString("password"))
    }
  }
}
