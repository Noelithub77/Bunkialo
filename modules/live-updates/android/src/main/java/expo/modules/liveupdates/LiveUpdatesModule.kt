package expo.modules.liveupdates

import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LiveUpdatesModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("LiveUpdates")

    AsyncFunction("setPlan") { cards: String ->
      LivePlan.save(context, cards)
      LiveUpdates.refresh(context)
    }

    AsyncFunction("clear") {
      LivePlan.clear(context)
      LiveUpdates.refresh(context)
    }

    AsyncFunction("savePhoto") { source: String, target: String, plate: List<Double>? ->
      savePhoto(context, source, target, plate?.map(Double::toFloat))
    }

    Function("isPromotionAllowed") {
      Build.VERSION.SDK_INT < 36 || NotificationManagerCompat.from(context).canPostPromotedNotifications()
    }

    Function("openPromotionSettings") {
      if (Build.VERSION.SDK_INT >= 36) {
        try {
          context.startActivity(
            Intent(Settings.ACTION_APP_NOTIFICATION_PROMOTION_SETTINGS)
              .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
          )
        } catch (_: ActivityNotFoundException) {
          // Some phones have no separate screen for live updates.
        }
      }
    }
  }
}
