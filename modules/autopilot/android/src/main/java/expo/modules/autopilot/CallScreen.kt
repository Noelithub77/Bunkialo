package expo.modules.autopilot

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat

internal const val SUN = 0xFFFFC562.toInt()
internal const val SKY = 0xFF7CC4FF.toInt()
internal const val SOFT = 0xFFA0A0A8.toInt()

/** Bunkialo's Nunito, which `app.config.ts` puts in the build. Its 700 is the boldest cut. */
@SuppressLint("DiscouragedApi") // The font belongs to the app, so this module only knows its name.
private fun nunito(context: Context): Typeface {
  val id = context.resources.getIdentifier("xml_nunito", "font", context.packageName)
  return (if (id == 0) null else ResourcesCompat.getFont(context, id)) ?: Typeface.DEFAULT
}

internal fun View.dp(value: Int) = (value * resources.displayMetrics.density).toInt()

/** A black screen that wakes the phone and shows over the lock screen. */
abstract class CallScreen : Activity() {
  private val nunito by lazy { nunito(this) }
  internal lateinit var call: Call

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val asked = Call.readFrom(intent)
    if (asked == null) {
      finish()
      return
    }
    call = asked
    if (Build.VERSION.SDK_INT >= 27) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    open()
  }

  /** Called once the class is known. */
  protected abstract fun open()

  /** Big numbers use `dp`, because they already fill the screen at the largest text size. */
  internal fun style(view: TextView, size: Float, color: Int = Color.WHITE, weight: Int = 400, fixed: Boolean = false) {
    view.setTextSize(if (fixed) TypedValue.COMPLEX_UNIT_DIP else TypedValue.COMPLEX_UNIT_SP, size)
    view.setTextColor(color)
    view.gravity = Gravity.CENTER
    view.typeface = if (Build.VERSION.SDK_INT >= 28) Typeface.create(nunito, weight, false)
    else Typeface.create(nunito, if (weight >= 600) Typeface.BOLD else Typeface.NORMAL)
  }

  internal fun text(words: CharSequence, size: Float, color: Int = Color.WHITE, weight: Int = 400, fixed: Boolean = false) =
    TextView(this).apply {
      style(this, size, color, weight, fixed)
      text = words
    }
}
