package expo.modules.autopilot

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import android.view.animation.DecelerateInterpolator
import androidx.core.graphics.ColorUtils
import kotlin.math.hypot

private const val DAWN = 0xFFFFAA5A.toInt()

/** A sun on the edge of the world. Dragging it up stops the alarm, and the sky brightens with it. */
@SuppressLint("ViewConstructor")
internal class HorizonView(context: Context, private val onRise: () -> Unit) : View(context) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val chevron = Path()
  private val sunRadius = dp(39).toFloat()
  private val climb = dp(150).toFloat()
  /** How far the sun is above the horizon, in pixels. */
  private var height = 0f
  private var grabbedAt: Float? = null
  private var risen = false
  private var hint = 0f
  private val hinting = ValueAnimator.ofFloat(0f, 1f).apply {
    duration = 1600
    repeatCount = ValueAnimator.INFINITE
    addUpdateListener {
      hint = it.animatedValue as Float
      if (grabbedAt == null && !risen) invalidate()
    }
  }

  init {
    contentDescription = "Stop alarm"
    isFocusable = true
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
  }

  private val horizon get() = getHeight() - dp(HORIZON).toFloat()
  private val sunY get() = horizon + dp(6) - height

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    hinting.start()
  }

  override fun onDetachedFromWindow() {
    hinting.cancel()
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) {
    val x = width / 2f
    val share = (height / climb).coerceIn(0f, 1f)
    val world = width * 0.97f
    val center = horizon + world

    // The sky: brightest at the edge of the world, and gone well below the clock.
    val reach = world + dp(170) + dp(150) * share
    fun sky(alpha: Float) = ColorUtils.setAlphaComponent(DAWN, (alpha * 255).toInt())
    paint.style = Paint.Style.FILL
    paint.shader = RadialGradient(
      x, center, reach, intArrayOf(sky(0.5f + 0.25f * share), sky(0.5f + 0.25f * share), sky(0.17f + 0.13f * share), sky(0f)),
      floatArrayOf(0f, world / reach, (world + dp(56)) / reach, 1f), Shader.TileMode.CLAMP,
    )
    canvas.drawRect(0f, center - reach, width.toFloat(), getHeight().toFloat(), paint)
    paint.shader = null
    paint.color = Color.BLACK
    canvas.drawCircle(x, center, world, paint)
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = dp(2).toFloat()
    paint.shader = LinearGradient(
      0f, 0f, width.toFloat(), 0f, intArrayOf(Color.TRANSPARENT, SUN, Color.TRANSPARENT), null, Shader.TileMode.CLAMP,
    )
    canvas.drawCircle(x, center, world, paint)

    // The sun and its own light.
    val glow = sunRadius * (2.1f + share)
    paint.style = Paint.Style.FILL
    paint.shader = RadialGradient(
      x, sunY, glow, ColorUtils.setAlphaComponent(SUN, 150), ColorUtils.setAlphaComponent(SUN, 0), Shader.TileMode.CLAMP,
    )
    canvas.drawCircle(x, sunY, glow, paint)
    paint.shader = null
    paint.color = SUN
    canvas.drawCircle(x, sunY, sunRadius, paint)

    // Two arrows drift up from the sun until it is held.
    if (grabbedAt == null && !risen) for (index in 0..1) drawChevron(canvas, x, sunY - sunRadius - dp(20) - dp(13) * index, index)
  }

  private fun drawChevron(canvas: Canvas, x: Float, y: Float, index: Int) {
    val wave = 1f - kotlin.math.abs(((hint - index * 0.22f + 1f) % 1f) * 2f - 1f)
    val (w, h) = dp(9).toFloat() to dp(8).toFloat()
    chevron.reset()
    chevron.moveTo(x - w, y + h / 2)
    chevron.lineTo(x, y - h / 2)
    chevron.lineTo(x + w, y + h / 2)
    paint.style = Paint.Style.STROKE
    paint.strokeCap = Paint.Cap.ROUND
    paint.strokeJoin = Paint.Join.ROUND
    paint.strokeWidth = dp(3).toFloat()
    paint.color = ColorUtils.setAlphaComponent(SUN, (70 + 185 * wave).toInt())
    canvas.drawPath(chevron, paint)
  }

  @SuppressLint("ClickableViewAccessibility") // A tap must not stop the alarm. TalkBack uses the action below.
  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (risen) return false
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        // A half-asleep thumb misses, so the sun can be grabbed well outside its edge.
        if (hypot(event.x - width / 2f, event.y - sunY) > sunRadius + dp(36)) return false
        grabbedAt = event.y + height
        performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
      }
      MotionEvent.ACTION_MOVE -> grabbedAt?.let {
        height = (it - event.y).coerceAtLeast(0f)
        if (height >= climb) rise() else invalidate()
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        grabbedAt = null
        moveTo(0f, 260)
      }
    }
    return true
  }

  private fun moveTo(target: Float, time: Long) = ValueAnimator.ofFloat(height, target).apply {
    duration = time
    interpolator = DecelerateInterpolator()
    addUpdateListener {
      if (grabbedAt != null) return@addUpdateListener
      height = it.animatedValue as Float
      invalidate()
    }
    start()
  }

  private fun rise() {
    risen = true
    grabbedAt = null
    performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
    moveTo(climb * 1.35f, 320)
    onRise()
  }

  override fun onInitializeAccessibilityNodeInfo(info: AccessibilityNodeInfo) {
    super.onInitializeAccessibilityNodeInfo(info)
    info.className = "android.widget.Button"
    info.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_CLICK)
    info.isClickable = true
  }

  override fun performAccessibilityAction(action: Int, arguments: Bundle?): Boolean {
    if (action != AccessibilityNodeInfo.ACTION_CLICK) return super.performAccessibilityAction(action, arguments)
    if (!risen) rise()
    return true
  }

  companion object {
    /** The horizon's distance from the bottom of the screen. */
    const val HORIZON = 232
  }
}
