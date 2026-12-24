package expo.modules.wifixnetwork

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.CaptivePortal
import android.net.ConnectivityManager
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.WindowInsetsController
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.concurrent.thread

/**
 * Opens from Android's own "Sign in to network" and signs in to campus Wi-Fi by itself. Any other
 * portal goes straight to the screen that came with the phone.
 */
class PortalSignInActivity : Activity() {
  private lateinit var title: TextView
  private lateinit var logo: WifixLogo
  private lateinit var retry: TextView
  private lateinit var page: TextView

  private val dark get() =
    resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(content())
    if (!dark && Build.VERSION.SDK_INT >= 30) {
      val light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
        WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
      window.insetsController?.setSystemBarsAppearance(light, light)
    }
    signIn()
  }

  private fun signIn() {
    show("Signing you in…", WifixLogo.Mood.BUSY)
    thread {
      val status = Wifix.signIn(this, By.ANDROID_SCREEN)
      runOnUiThread { if (!isDestroyed) finishWith(status) }
    }
  }

  private fun finishWith(status: WifiStatus) {
    when {
      status.state == WifiState.ONLINE -> {
        show("You’re signed in", WifixLogo.Mood.GOOD)
        if (Build.VERSION.SDK_INT >= 30) title.performHapticFeedback(HapticFeedbackConstants.CONFIRM)
        portal()?.reportCaptivePortalDismissed()
        title.postDelayed({ finishAndRemoveTask() }, 1200)
      }
      // The phone's own screen may go past a VPN, and an app may not.
      status.problem == Problem.VPN || status.state == WifiState.CAPTIVE && !status.campus -> openPhoneScreen()
      status.state == WifiState.NO_WIFI -> show("Wi-Fi is off")
      status.problem == Problem.REJECTED -> show("The portal refused your password")
      status.problem == Problem.NO_ACCOUNT -> openPhoneScreen()
      else -> show("Couldn’t sign in")
    }
  }

  private fun show(text: String, mood: WifixLogo.Mood = WifixLogo.Mood.BAD) {
    title.text = text
    logo.show(mood)
    retry.visibility = if (mood == WifixLogo.Mood.BAD) View.VISIBLE else View.GONE
    page.visibility = retry.visibility
  }

  /** The screen that came with the phone finishes the job with the same portal and network. */
  private fun openPhoneScreen() {
    val handler = packageManager
      .queryIntentActivities(Intent(ConnectivityManager.ACTION_CAPTIVE_PORTAL_SIGN_IN), PackageManager.MATCH_DEFAULT_ONLY)
      .firstOrNull { it.activityInfo.packageName != packageName }?.activityInfo
    if (handler == null) {
      show("Couldn’t sign in")
      return
    }
    startActivity(
      Intent(ConnectivityManager.ACTION_CAPTIVE_PORTAL_SIGN_IN)
        .putExtras(intent)
        .setComponent(ComponentName(handler.packageName, handler.name))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    )
    finishAndRemoveTask()
  }

  @Suppress("DEPRECATION")
  private fun portal(): CaptivePortal? = if (Build.VERSION.SDK_INT >= 33) {
    intent.getParcelableExtra(ConnectivityManager.EXTRA_CAPTIVE_PORTAL, CaptivePortal::class.java)
  } else {
    intent.getParcelableExtra(ConnectivityManager.EXTRA_CAPTIVE_PORTAL)
  }

  private fun content(): View {
    val ink = if (dark) Color.WHITE else Color.BLACK
    val soft = if (dark) 0xFF9A9A9A.toInt() else 0xFF666666.toInt()
    fun text(size: Float, color: Int, bold: Boolean = false) = TextView(this).apply {
      textSize = size
      setTextColor(color)
      gravity = Gravity.CENTER
      if (bold) typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    }
    title = text(22f, ink, bold = true).apply { accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE }
    logo = WifixLogo(this, dark)
    retry = text(15f, 0xFF241700.toInt(), bold = true).apply {
      text = "Try again"
      background = GradientDrawable().apply { setColor(ACCENT); cornerRadius = dp(24).toFloat() }
      setPadding(dp(28), 0, dp(28), 0)
      setOnClickListener { signIn() }
    }
    page = text(15f, soft).apply {
      text = "Open the sign-in page"
      setPadding(dp(16), 0, dp(16), 0)
      setOnClickListener { openPhoneScreen() }
    }
    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(if (dark) Color.BLACK else Color.WHITE)
      val wrap = LinearLayout.LayoutParams.WRAP_CONTENT
      fun add(view: View, width: Int, height: Int, top: Int) =
        addView(view, LinearLayout.LayoutParams(width, height).apply { topMargin = dp(top) })
      add(logo, dp(208), dp(136), 0)
      add(title, wrap, wrap, 24)
      add(text(14f, soft).apply { text = "Campus Wi-Fi, by Bunkialo" }, wrap, wrap, 6)
      add(retry, wrap, dp(48), 28)
      add(page, wrap, dp(48), 4)
    }
  }

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

  companion object {
    private const val ACCENT = 0xFFFFC562.toInt()

    /** Off until the app has a campus login, so nobody else is asked which app should open a portal. */
    fun setEnabled(context: Context, enabled: Boolean) {
      val state = if (enabled) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
      val component = ComponentName(context, PortalSignInActivity::class.java)
      if (context.packageManager.getComponentEnabledSetting(component) != state) {
        context.packageManager.setComponentEnabledSetting(component, state, PackageManager.DONT_KILL_APP)
      }
    }
  }
}
