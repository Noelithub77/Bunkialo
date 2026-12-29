package expo.modules.autopilot

import android.app.AutomaticZenRule
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.service.notification.Condition
import android.service.notification.ZenPolicy
import androidx.annotation.RequiresApi
import androidx.core.content.edit
import androidx.core.net.toUri

private const val NAME = "Quiet in class"
private val CONDITION = "condition://expo.modules.autopilot/class".toUri()

/**
 * Do Not Disturb during classes. Android 17 ignores apps that change the ringer from the background, so
 * this is a rule of Bunkialo's own, which the student sees and can change in the phone's settings.
 */
internal object QuietRule {
  private fun prefs(context: Context) = context.getSharedPreferences("autopilot-quiet", Context.MODE_PRIVATE)
  private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

  fun isAllowed(context: Context) = manager(context).isNotificationPolicyAccessGranted

  /** Acts only when a class starts or ends, so a student who ends the quiet early keeps the sound. */
  fun set(context: Context, on: Boolean, certain: Boolean) {
    if (!isAllowed(context)) {
      prefs(context).edit { putBoolean("on", false) }
      return
    }
    if (!certain && on == prefs(context).getBoolean("on", false)) return
    if (Build.VERSION.SDK_INT >= 29) switch(context, on) else filter(context, on)
    prefs(context).edit { putBoolean("on", on) }
  }

  fun remove(context: Context) {
    if (isAllowed(context)) {
      set(context, on = false, certain = false)
      val id = prefs(context).getString("rule", null)
      if (id != null && Build.VERSION.SDK_INT >= 29) manager(context).removeAutomaticZenRule(id)
    }
    prefs(context).edit { clear() }
  }

  @RequiresApi(29)
  private fun switch(context: Context, on: Boolean) {
    val saved = prefs(context).getString("rule", null)?.takeIf { manager(context).getAutomaticZenRule(it) != null }
    if (saved == null && !on) return
    val id = saved ?: manager(context).addAutomaticZenRule(rule(context)).also { prefs(context).edit { putString("rule", it) } }
    val state = if (on) Condition.STATE_TRUE else Condition.STATE_FALSE
    val words = if (on) "In class" else "Not in class"
    manager(context).setAutomaticZenRuleState(
      id,
      if (Build.VERSION.SDK_INT >= 35) Condition(CONDITION, words, state, Condition.SOURCE_SCHEDULE)
      else Condition(CONDITION, words, state),
    )
  }

  @RequiresApi(29)
  private fun rule(context: Context): AutomaticZenRule {
    val policy = ZenPolicy.Builder()
      .allowAlarms(true).allowMedia(true).allowRepeatCallers(true)
      .allowCalls(ZenPolicy.PEOPLE_TYPE_NONE).allowMessages(ZenPolicy.PEOPLE_TYPE_NONE)
      .allowReminders(false).allowEvents(false).allowSystem(false)
      .build()
    val app = context.packageManager.getLaunchIntentForPackage(context.packageName)?.component
    if (Build.VERSION.SDK_INT >= 35) {
      return AutomaticZenRule.Builder(NAME, CONDITION)
        .setType(AutomaticZenRule.TYPE_SCHEDULE_CALENDAR).setTriggerDescription("During your classes")
        .setConfigurationActivity(app).setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
        .setZenPolicy(policy).build()
    }
    @Suppress("DEPRECATION") // The builder needs Android 15.
    return AutomaticZenRule(NAME, null, app, CONDITION, policy, NotificationManager.INTERRUPTION_FILTER_PRIORITY, true)
  }

  /** Before Android 10 there is only one Do Not Disturb, so it is left alone when someone else turned it on. */
  private fun filter(context: Context, on: Boolean) {
    val (from, to) = NotificationManager.INTERRUPTION_FILTER_ALL to NotificationManager.INTERRUPTION_FILTER_PRIORITY
    val expected = if (on) from else to
    if (manager(context).currentInterruptionFilter == expected) manager(context).setInterruptionFilter(if (on) to else from)
  }
}
