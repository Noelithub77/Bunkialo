package expo.modules.autopilot

import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.view.Gravity
import android.view.View
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.Space
import android.widget.TextView

/** "Class in 10 min" after a long break. The phone only vibrates, and this closes itself once class starts. */
class NudgeActivity : CallScreen() {
  private val main = Handler(Looper.getMainLooper())
  private var time: TextView? = null

  override fun open() {
    setContentView(content())
    count()
  }

  override fun onDestroy() {
    main.removeCallbacksAndMessages(null)
    super.onDestroy()
  }

  private fun count() {
    val left = call.start - System.currentTimeMillis()
    if (left <= 0) {
      finishAndRemoveTask()
      return
    }
    // The alarm itself comes a moment late, and that is still ten minutes.
    val minutes = ((left + MINUTE / 2) / MINUTE).coerceAtLeast(1)
    val words = SpannableStringBuilder("$minutes")
    val unit = words.length
    words.append(" min")
    words.setSpan(RelativeSizeSpan(0.29f), unit, words.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    words.setSpan(ForegroundColorSpan(SOFT), unit, words.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    time?.text = words
    main.postDelayed(::count, (left + MINUTE / 2 - 1) % MINUTE + 1)
  }

  private fun content(): View {
    val page = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(dp(24), dp(112), dp(24), dp(72))
    }
    page.background = GradientDrawable().apply {
      gradientType = GradientDrawable.RADIAL_GRADIENT
      colors = intArrayOf(0xFF37597F.toInt(), 0xFF0D1620.toInt(), Color.BLACK)
      setGradientCenter(0.5f, 1.04f)
      gradientRadius = resources.displayMetrics.heightPixels * 0.5f
    }
    val wrap = LinearLayout.LayoutParams.WRAP_CONTENT
    fun add(view: View, width: Int, height: Int, top: Int) =
      page.addView(view, LinearLayout.LayoutParams(width, height).apply { topMargin = page.dp(top) })
    fun round(icon: Int, inset: Int, color: Int) = ImageView(this).apply {
      setImageResource(icon)
      setPadding(dp(inset), dp(inset), dp(inset), dp(inset))
      background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(color) }
    }
    add(round(R.drawable.autopilot_vibrate, 17, 0x247CC4FF), page.dp(68), page.dp(68), 0)
    add(text("Class in", 17f, SOFT, 500), wrap, wrap, 22)
    time = text("", 104f, weight = 700, fixed = true).apply { letterSpacing = -0.03f; includeFontPadding = false }
    add(time!!, wrap, wrap, 0)
    add(text(call.title, 22f, weight = 600).apply { maxLines = 2 }, wrap, wrap, 14)
    add(text(call.detail, 16f, SOFT), wrap, wrap, 4)
    page.addView(Space(this), LinearLayout.LayoutParams(0, 0, 1f))
    val close = round(R.drawable.autopilot_close, 22, SKY).apply {
      contentDescription = "Close"
      setOnClickListener {
        Notices.cancelNudge(this@NudgeActivity)
        finishAndRemoveTask()
      }
    }
    add(close, page.dp(76), page.dp(76), 0)
    return page
  }
}
