package expo.modules.wifixnetwork

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.view.View
import android.view.animation.LinearInterpolator
import androidx.core.graphics.withSave

/** The WiFix name, whose tall i sends the signal. The same drawing as `wifix-logo.tsx` in the app. */
internal class WifixLogo(context: Context, private val dark: Boolean) : View(context) {
  enum class Mood { BUSY, GOOD, BAD }

  private val letters = Path().apply {
    line(14f, 64f, 28f, 120f, 43f, 78f, 58f, 120f, 72f, 64f)
    line(94f, 86f, 94f, 120f)
    line(118f, 120f, 118f, 64f, 146f, 64f)
    line(118f, 92f, 140f, 92f)
    line(168f, 62f, 168f, 120f)
    line(190f, 86f, 218f, 120f)
    line(218f, 86f, 190f, 120f)
  }
  private val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeWidth = 13f
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
    color = if (dark) 0xFFFAFAFA.toInt() else 0xFF171717.toInt()
  }
  private val wave = Paint(ink).apply { strokeWidth = 7.5f }
  private val dot = Paint(Paint.ANTI_ALIAS_FLAG)
  private var mood = Mood.BUSY
  private var time = 0f
  private var clock: ValueAnimator? = null

  init {
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  fun show(next: Mood) {
    mood = next
    clock?.cancel()
    clock = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = if (next == Mood.BUSY) BUSY_MS else SETTLE_MS
      if (next == Mood.BUSY) repeatCount = ValueAnimator.INFINITE
      interpolator = LinearInterpolator()
      addUpdateListener { time = it.animatedValue as Float; invalidate() }
      start()
    }
  }

  override fun onDetachedFromWindow() {
    clock?.cancel()
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) {
    val color = when (mood) {
      Mood.BUSY -> if (dark) "#FFC562" else "#C88608"
      Mood.GOOD -> if (dark) "#7ADBC8" else "#0F766E"
      Mood.BAD -> if (dark) "#FF9993" else "#AD2525"
    }.let(Color::parseColor)
    val scale = minOf(width / WIDTH, height / HEIGHT)
    canvas.withSave {
      translate((width - WIDTH * scale) / 2, (height - HEIGHT * scale) / 2)
      scale(scale, scale)
      translate(-4f, 12f)
      drawPath(letters, ink)
      dot.color = color
      drawCircle(94f, 65f, 7.5f, dot)
      drawCircle(168f, 40f, 7.5f, dot)
      for (index in 0..2) {
        val radius = 17f + index * 13f
        wave.color = color
        wave.alpha = (255 * (DIM + (1 - DIM) * light(index))).toInt()
        drawArc(168f - radius, 40f - radius, 168f + radius, 40f + radius, 225f, 90f, false, wave)
      }
    }
  }

  /** How bright a wave is, from 0 to 1. Each one follows the wave inside it. */
  private fun light(index: Int): Float = when (mood) {
    Mood.BAD -> 0f
    Mood.GOOD -> ((time * SETTLE_MS - index * STEP_MS) / 260f).coerceIn(0f, 1f)
    Mood.BUSY -> {
      val at = (time - index * STEP_MS / BUSY_MS.toFloat() + 1) % 1
      if (at < 0.3f) at / 0.3f else (1 - (at - 0.3f) / 0.4f).coerceAtLeast(0f)
    }
  }

  private fun Path.line(vararg points: Float) {
    moveTo(points[0], points[1])
    for (i in 2 until points.size step 2) lineTo(points[i], points[i + 1])
  }

  private companion object {
    const val WIDTH = 224f
    const val HEIGHT = 146f
    const val DIM = 0.22f
    const val STEP_MS = 160
    const val BUSY_MS = 1400L
    const val SETTLE_MS = 580L
  }
}
