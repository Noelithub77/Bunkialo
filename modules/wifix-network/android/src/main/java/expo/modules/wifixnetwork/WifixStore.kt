package expo.modules.wifixnetwork

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.core.content.edit
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.security.KeyStore
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal class Account(val username: String, val password: String)

/** What WiFix remembers while the app is closed. */
internal class WifixStore(context: Context) {
  private val prefs = context.applicationContext.getSharedPreferences("wifix", Context.MODE_PRIVATE)
  private val traceFile = File(context.applicationContext.filesDir, "wifix-trace.txt")

  /** Auto reconnect. */
  var auto: Boolean
    get() = prefs.getBoolean("auto", false)
    set(value) = prefs.edit { putBoolean("auto", value) }

  /** Whether a sign-in shows a notification. */
  var notices: Boolean
    get() = prefs.getBoolean("notices", true)
    set(value) = prefs.edit { putBoolean("notices", value) }

  /** The Wi-Fi the student signed out of by hand. Auto reconnect leaves it alone until Wi-Fi reconnects. */
  var signedOutOf: Long
    get() = prefs.getLong("signedOutOf", 0)
    set(value) = prefs.edit { putLong("signedOutOf", value) }

  /** The Wi-Fi that stayed online after a sign-out, because this part of campus asks nobody to sign in. */
  var openOn: Long
    get() = prefs.getLong("openOn", 0)
    set(value) = prefs.edit { putLong("openOn", value) }

  /** The portal refused this password. Trying again by itself could lock the account. */
  var rejected: Boolean
    get() = prefs.getBoolean("rejected", false)
    set(value) = prefs.edit { putBoolean("rejected", value) }

  /** The portal page that keeps this session going, and the Wi-Fi it belongs to. */
  var keepalive: String?
    get() = prefs.getString("keepalive", null)
    set(value) = prefs.edit { putString("keepalive", value) }
  var keepaliveOn: Long
    get() = prefs.getLong("keepaliveOn", 0)
    set(value) = prefs.edit { putLong("keepaliveOn", value) }

  var signedInAt: Long
    get() = prefs.getLong("signedInAt", 0)
    set(value) = prefs.edit { putLong("signedInAt", value) }

  /** Counts registrations with Android, because each one needs its own identity. */
  var listener: Int
    get() = prefs.getInt("listener", 0)
    set(value) = prefs.edit(commit = true) { putInt("listener", value) }

  /** The campus login, encrypted with a key that never leaves the phone's keystore. */
  var account: Account?
    get() = try {
      prefs.getString("account", null)?.let { saved ->
        val bytes = Base64.decode(saved, Base64.NO_WRAP)
        val cipher = Cipher.getInstance(CIPHER)
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, bytes, 0, IV_BYTES))
        val plain = JSONObject(String(cipher.doFinal(bytes, IV_BYTES, bytes.size - IV_BYTES)))
        Account(plain.getString("username"), plain.getString("password"))
      }
    } catch (_: Exception) {
      // Restored from a backup of another phone, or the key is gone. The app saves it again when it opens.
      null
    }
    set(value) = prefs.edit {
      if (value == null) {
        remove("account")
      } else {
        val cipher = Cipher.getInstance(CIPHER)
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val plain = JSONObject().put("username", value.username).put("password", value.password).toString()
        putString("account", Base64.encodeToString(cipher.iv + cipher.doFinal(plain.toByteArray()), Base64.NO_WRAP))
      }
    }

  /** Network identities start over after a restart. */
  fun forgetNetworks() = prefs.edit {
    remove("signedOutOf")
    remove("openOn")
    remove("keepalive")
    remove("keepaliveOn")
  }

  /** What happened and what set it off. The app turns this into words, so they can change without a new build. */
  fun record(event: String, by: By? = null, detail: String? = null, minutes: Long? = null) = synchronized(LOG_LOCK) {
    trace(listOfNotNull("event $event", by?.let { "by ${it.code}" }, minutes?.let { "$it min" }, detail).joinToString(", "))
    val events = JSONArray(prefs.getString("events", "[]"))
    events.put(
      JSONObject().put("at", System.currentTimeMillis()).put("event", event)
        .putOpt("by", by?.code).putOpt("detail", detail).putOpt("minutes", minutes),
    )
    while (events.length() > MAX_EVENTS) events.remove(0)
    prefs.edit { putString("events", events.toString()); remove("log") }
  }

  /** Hands the events to the app, which keeps them from then on. */
  fun takeEvents(): String = synchronized(LOG_LOCK) {
    val events = prefs.getString("events", null) ?: "[]"
    prefs.edit { remove("events") }
    events
  }

  /** Every step, for whoever has to find a fault. Never write a portal address with its query: it carries the session. */
  fun trace(line: String) = synchronized(LOG_LOCK) {
    android.util.Log.i("WiFix", line)
    try {
      if (traceFile.length() > MAX_TRACE) traceFile.writeText(traceFile.readText().takeLast(MAX_TRACE / 2).substringAfter('\n'))
      traceFile.appendText("${LocalDateTime.now().format(TRACE_TIME)} $line\n")
    } catch (_: IOException) {
      // A full disk must not stop a sign-in.
    }
  }

  fun readTrace(): String = synchronized(LOG_LOCK) { if (traceFile.exists()) traceFile.readText() else "" }

  private fun key(): SecretKey {
    val keys = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (keys.getKey(KEY, null) as? SecretKey)?.let { return it }
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
      init(
        KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
          .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
          .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
          .build(),
      )
      generateKey()
    }
  }

  private companion object {
    const val KEY = "wifix"
    const val CIPHER = "AES/GCM/NoPadding"
    const val IV_BYTES = 12
    const val MAX_EVENTS = 100
    const val MAX_TRACE = 64 * 1024
    val TRACE_TIME: DateTimeFormatter = DateTimeFormatter.ofPattern("MM-dd HH:mm:ss.SSS")
    val LOG_LOCK = Any()
  }
}
