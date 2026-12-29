package expo.modules.autopilot

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator

internal val ALARM_SOUND: AudioAttributes = AudioAttributes.Builder()
  .setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()

/** Vibrates as an alarm, because a notification's own vibration is dropped on a phone set to silent. */
internal object Buzz {
  private val ALARM = longArrayOf(0, 600, 900)
  private val NUDGE = longArrayOf(0, 450, 250, 450, 700, 450, 250, 450)

  private fun vibrator(context: Context) = context.getSystemService(Vibrator::class.java)

  @Suppress("DEPRECATION") // The newer calls need Android 13.
  private fun play(context: Context, pattern: LongArray, repeat: Int) {
    if (Build.VERSION.SDK_INT >= 26) vibrator(context).vibrate(VibrationEffect.createWaveform(pattern, repeat), ALARM_SOUND)
    else vibrator(context).vibrate(pattern, repeat, ALARM_SOUND)
  }

  fun alarm(context: Context) = play(context, ALARM, 0)

  fun nudge(context: Context, onEnd: () -> Unit) {
    play(context, NUDGE, -1)
    Handler(Looper.getMainLooper()).postDelayed(onEnd, NUDGE.sum())
  }

  fun stop(context: Context) = vibrator(context).cancel()
}
