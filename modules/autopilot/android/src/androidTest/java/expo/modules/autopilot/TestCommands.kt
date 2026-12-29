package expo.modules.autopilot

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject

/**
 * Plans moments a few seconds from now, so the alarms can be tried without the app:
 *
 *   adb shell am broadcast -n expo.modules.autopilot.test/expo.modules.autopilot.TestCommands --ei wake 15
 *
 * `wake` and `nudge` are seconds from now. `quiet` starts a class then, which lasts `quietFor` seconds.
 * Without any of them, everything is turned off.
 */
class TestCommands : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val now = System.currentTimeMillis()
    fun at(name: String) = if (intent.hasExtra(name)) now + intent.getIntExtra(name, 0) * 1000L else null
    val moments = JSONArray()
    fun call(kind: String, at: Long, early: Int) = moments.put(
      JSONObject().put("kind", kind).put("at", at).put("start", at + early * MINUTE)
        .put("title", "Differential Equations").put("detail", "9 am, BC 302"),
    )
    at("wake")?.let { call("wake", it, 60) }
    at("nudge")?.let { call("nudge", it, 10) }
    at("quiet")?.let {
      moments.put(JSONObject().put("kind", "quiet").put("at", it).put("until", it + intent.getIntExtra("quietFor", 20) * 1000L))
    }
    if (moments.length() == 0) return Autopilot.clear(context)
    AutopilotPlan.save(context, moments.toString())
    Autopilot.refresh(context)
  }
}

class TestHome : Activity()
