package expo.modules.autopilot

import android.graphics.drawable.GradientDrawable
import android.media.AudioManager
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextClock
import android.widget.TextView

/** The morning alarm, over the lock screen. The sound belongs to `AlarmService`, so closing this keeps it ringing. */
class AlarmActivity : CallScreen() {
  private val close = { finishAndRemoveTask() }

  override fun open() {
    if (AlarmService.ringing == null) {
      close()
      return
    }
    AlarmService.onEnd = close
    volumeControlStream = AudioManager.STREAM_ALARM
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    setContentView(content())
  }

  override fun onDestroy() {
    if (AlarmService.onEnd === close) AlarmService.onEnd = null
    super.onDestroy()
  }

  private fun content(): View {
    val page = FrameLayout(this)
    val wrap = FrameLayout.LayoutParams.WRAP_CONTENT
    val fill = FrameLayout.LayoutParams.MATCH_PARENT
    val horizon = HorizonView(this) {
      page.animate().alpha(0f).setStartDelay(180).setDuration(240).withEndAction { AlarmService.stop(this) }
    }
    page.addView(horizon, FrameLayout.LayoutParams(fill, fill))

    val words = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL }
    fun add(view: View, top: Int) =
      words.addView(view, LinearLayout.LayoutParams(wrap, wrap).apply { topMargin = page.dp(top) })
    add(clock("EEE", "EEE") { style(it, 17f, SOFT, 500) }, 0)
    add(clock("h:mm", "H:mm") { style(it, 104f, weight = 700, fixed = true); it.letterSpacing = -0.04f; it.includeFontPadding = false }, 0)
    add(text(call.title, 22f, weight = 600).apply { maxLines = 2; setPadding(dp(24), 0, dp(24), 0) }, 14)
    add(text(call.detail, 16f, SOFT), 4)
    page.addView(words, FrameLayout.LayoutParams(fill, wrap, Gravity.TOP).apply { topMargin = page.dp(TOP) })

    page.addView(
      text("Drag up to stop", 15.5f, SUN, 600).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO },
      FrameLayout.LayoutParams(wrap, wrap, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL).apply { bottomMargin = page.dp(142) },
    )
    page.addView(
      text("Snooze 10 min", 16f, weight = 600).apply {
        background = GradientDrawable().apply { cornerRadius = dp(28).toFloat(); setStroke(dp(1), 0xFF3A3A3A.toInt()); setColor(0xFF000000.toInt()) }
        setPadding(dp(28), 0, dp(28), 0)
        setOnClickListener { AlarmService.snooze(this@AlarmActivity) }
      },
      FrameLayout.LayoutParams(wrap, page.dp(56), Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL).apply { bottomMargin = page.dp(64) },
    )
    return page
  }

  private fun clock(half: String, full: String, look: (TextView) -> Unit) = TextClock(this).apply {
    format12Hour = half
    format24Hour = full
    look(this)
  }

  companion object {
    private const val TOP = 104
  }
}
