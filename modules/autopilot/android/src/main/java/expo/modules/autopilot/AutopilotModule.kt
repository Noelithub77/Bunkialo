package expo.modules.autopilot

import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.core.net.toUri
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AutopilotModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Autopilot")

    AsyncFunction("setPlan") { moments: String ->
      AutopilotPlan.save(context, moments)
      Autopilot.refresh(context)
    }

    AsyncFunction("clear") { Autopilot.clear(context) }

    Function("access") {
      mapOf(
        "quiet" to QuietRule.isAllowed(context),
        "fullScreen" to (Build.VERSION.SDK_INT < 34 ||
          context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()),
      )
    }

    Function("openQuietSettings") {
      // Straight to Bunkialo's own switch where the phone has such a page, or else the list of apps.
      open(Intent("android.settings.NOTIFICATION_POLICY_ACCESS_DETAIL_SETTINGS", "package:${context.packageName}".toUri())) ||
        open(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
      Unit
    }

    Function("openFullScreenSettings") {
      if (Build.VERSION.SDK_INT >= 34) {
        open(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, "package:${context.packageName}".toUri()))
      }
      Unit
    }

    AsyncFunction("showSample") { kind: String ->
      Autopilot.sample(context, if (kind == "wake") Call.Kind.WAKE else Call.Kind.NUDGE)
    }
  }

  private fun open(intent: Intent): Boolean = try {
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    true
  } catch (_: ActivityNotFoundException) {
    false
  } catch (_: SecurityException) {
    false
  }
}
