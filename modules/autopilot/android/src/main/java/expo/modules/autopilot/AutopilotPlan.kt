package expo.modules.autopilot

import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONException
import java.io.File

/** Something the phone does on its own. Mirrors AutopilotMoment in src/types/autopilot.ts. Times are epoch milliseconds. */
internal sealed interface Moment {
  val at: Long
}

/** A class to get to: the morning alarm, or the vibration after a long break. */
internal data class Call(
  val kind: Kind,
  override val at: Long,
  val start: Long,
  val title: String,
  val detail: String,
) : Moment {
  enum class Kind { WAKE, NUDGE }

  /** An alarm carries its class with it, so a plan that changes meanwhile cannot change what it shows. */
  fun writeTo(intent: Intent): Intent = intent
    .putExtra("kind", kind.name).putExtra("at", at).putExtra("start", start)
    .putExtra("title", title).putExtra("detail", detail)

  companion object {
    fun readFrom(intent: Intent?): Call? {
      val kind = Kind.entries.find { it.name == intent?.getStringExtra("kind") } ?: return null
      return Call(
        kind, intent!!.getLongExtra("at", 0), intent.getLongExtra("start", 0),
        intent.getStringExtra("title").orEmpty(), intent.getStringExtra("detail").orEmpty(),
      )
    }
  }
}

internal data class Quiet(override val at: Long, val until: Long) : Moment

internal object AutopilotPlan {
  private fun file(context: Context) = File(context.filesDir, "autopilot.json")

  /** Reads the moments before saving them, so a bad plan never replaces a good one. */
  fun save(context: Context, json: String) {
    parse(json)
    val next = File(context.filesDir, "autopilot.tmp")
    next.writeText(json)
    check(next.renameTo(file(context))) { "Could not save the Autopilot plan" }
  }

  fun clear(context: Context) {
    file(context).delete()
  }

  fun load(context: Context): List<Moment> {
    val saved = file(context)
    if (!saved.exists()) return emptyList()
    return try {
      parse(saved.readText())
    } catch (_: JSONException) {
      emptyList()
    }
  }

  private fun parse(json: String): List<Moment> {
    val list = JSONArray(json)
    return List(list.length()) { index ->
      val moment = list.getJSONObject(index)
      val at = moment.getLong("at")
      when (val kind = moment.getString("kind")) {
        "quiet" -> Quiet(at, moment.getLong("until"))
        "wake", "nudge" -> Call(
          if (kind == "wake") Call.Kind.WAKE else Call.Kind.NUDGE,
          at, moment.getLong("start"), moment.getString("title"), moment.getString("detail"),
        )
        else -> throw JSONException("Unknown moment $kind")
      }
    }
  }
}
