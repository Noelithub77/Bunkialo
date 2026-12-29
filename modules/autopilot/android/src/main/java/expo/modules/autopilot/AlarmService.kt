package expo.modules.autopilot

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.content.ContextCompat
import java.io.IOException

private const val RINGS_FOR = 10 * MINUTE
/** Long enough to notice, and short enough when there is no way to show a stop button. */
private const val RINGS_BLIND_FOR = 45_000L
private const val VOLUME_STEPS = 20

/** Rings the morning alarm until it is stopped, snoozed or has rung for ten minutes. */
class AlarmService : Service() {
  private val main = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var focus: AudioFocusRequest? = null
  private var awake: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val call = Call.readFrom(intent)
    if (call == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    ringing = call
    val notification = Notices.alarm(this, call)
    if (Build.VERSION.SDK_INT >= 34) startForeground(Notices.ALARM_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
    else startForeground(Notices.ALARM_ID, notification)
    release()
    val lasts = if (Notices.canShowAlarm(this)) RINGS_FOR else RINGS_BLIND_FOR
    awake = getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bunkialo:alarm").apply { acquire(lasts + MINUTE) }
    Buzz.alarm(this)
    // A call is not a moment for a loud alarm. The phone still vibrates and shows it.
    if (getSystemService(AudioManager::class.java).mode !in CALL_MODES) play()
    main.postDelayed({
      Notices.showMissed(this, call)
      stopSelf()
    }, lasts)
    return START_REDELIVER_INTENT
  }

  private fun play() {
    val sounds = listOfNotNull(
      RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM),
      RingtoneManager.getValidRingtoneUri(this),
      RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_RINGTONE),
      RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_NOTIFICATION),
    )
    player = sounds.firstNotNullOfOrNull(::playerFor) ?: return
    if (Build.VERSION.SDK_INT >= 26) {
      focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(ALARM_SOUND).build()
        .also { getSystemService(AudioManager::class.java).requestAudioFocus(it) }
    }
    raise(1)
  }

  /** Null when the sound was deleted or cannot be read. */
  private fun playerFor(sound: Uri): MediaPlayer? {
    val next = MediaPlayer()
    return try {
      next.apply {
        setAudioAttributes(ALARM_SOUND)
        setDataSource(this@AlarmService, sound)
        isLooping = true
        prepare()
        setVolume(0f, 0f)
        start()
      }
    } catch (_: IOException) {
      next.release()
      null
    } catch (_: RuntimeException) {
      next.release()
      null
    }
  }

  /** Starts soft and reaches the phone's alarm volume after twenty seconds. */
  private fun raise(step: Int) {
    val share = step.toFloat() / VOLUME_STEPS
    player?.setVolume(share, share)
    if (step < VOLUME_STEPS) main.postDelayed({ raise(step + 1) }, 1000)
  }

  private fun release() {
    main.removeCallbacksAndMessages(null)
    Buzz.stop(this)
    player?.release()
    player = null
    if (Build.VERSION.SDK_INT >= 26) focus?.let { getSystemService(AudioManager::class.java).abandonAudioFocusRequest(it) }
    focus = null
    awake?.takeIf { it.isHeld }?.release()
    awake = null
  }

  override fun onDestroy() {
    release()
    ringing = null
    onEnd?.invoke()
    super.onDestroy()
  }

  companion object {
    private val CALL_MODES = setOf(AudioManager.MODE_IN_CALL, AudioManager.MODE_IN_COMMUNICATION)

    internal var ringing: Call? = null
      private set
    /** The alarm screen closes with the sound, however it was stopped. */
    internal var onEnd: (() -> Unit)? = null

    internal fun start(context: Context, call: Call) =
      ContextCompat.startForegroundService(context, call.writeTo(Intent(context, AlarmService::class.java)))

    fun stop(context: Context) {
      context.stopService(Intent(context, AlarmService::class.java))
    }

    fun snooze(context: Context) {
      ringing?.let { Autopilot.snooze(context, it) }
      stop(context)
    }
  }
}
