package expo.modules.liveupdates

import android.content.Context
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.File

/** Mirrors LiveCard in src/types/live-update.ts. Times are epoch milliseconds. */
internal data class LiveCard(
  val id: String,
  val kind: String,
  val from: Long,
  val start: Long,
  val end: Long,
  val countTo: Long,
  val title: String,
  val text: String,
  val detail: String?,
  val before: String,
  val during: String,
  val color: String,
  val link: String,
  val action: String?,
  val picture: JSONObject?,
  val photo: String?,
  val icon: JSONObject?,
  val checks: List<Long>,
) {
  val isDeadline get() = kind == "deadline"
  /** Pinned cards count down in place. The others are ordinary notifications with a big picture. */
  val isPinned get() = kind == "class" || kind == "meal" || kind == "deadline"
  /** The way to another room is worth a sound. */
  val isAlert get() = kind == "walk"
}

internal object LivePlan {
  private fun file(context: Context) = File(context.filesDir, "live-updates.json")

  /** Reads the cards before saving them, so a bad plan never replaces a good one. */
  fun save(context: Context, json: String) {
    parse(json)
    val next = File(context.filesDir, "live-updates.tmp")
    next.writeText(json)
    check(next.renameTo(file(context))) { "Could not save live updates" }
  }

  fun clear(context: Context) {
    file(context).delete()
  }

  fun load(context: Context): List<LiveCard> {
    val saved = file(context)
    if (!saved.exists()) return emptyList()
    return try {
      parse(saved.readText())
    } catch (_: JSONException) {
      emptyList()
    }
  }

  private fun parse(json: String): List<LiveCard> {
    val list = JSONArray(json)
    return List(list.length()) { index ->
      val card = list.getJSONObject(index)
      val checks = card.optJSONArray("checks")
      LiveCard(
        id = card.getString("id"),
        kind = card.getString("kind"),
        from = card.getLong("from"),
        start = card.getLong("start"),
        end = card.getLong("end"),
        countTo = card.optLong("countTo", card.getLong("end")),
        title = card.getString("title"),
        text = card.getString("text"),
        detail = if (card.has("detail")) card.getString("detail") else null,
        before = card.getString("before"),
        during = card.getString("during"),
        color = card.getString("color"),
        link = card.getString("link"),
        action = if (card.has("action")) card.getString("action") else null,
        picture = card.optJSONObject("picture"),
        photo = if (card.has("photo")) card.getString("photo") else null,
        icon = card.optJSONObject("icon"),
        checks = if (checks == null) emptyList() else List(checks.length()) { checks.getLong(it) },
      )
    }
  }
}
