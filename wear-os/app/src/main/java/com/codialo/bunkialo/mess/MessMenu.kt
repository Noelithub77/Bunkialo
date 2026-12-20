package com.codialo.bunkialo.mess

import android.content.Context
import androidx.compose.runtime.Immutable
import com.codialo.bunkialo.R
import com.codialo.bunkialo.schedule.Pastel
import org.json.JSONArray
import java.io.InputStreamReader
import java.time.DayOfWeek
import java.time.LocalDateTime

enum class MealType(
    val label: String,
    val pastel: Pastel,
) {
    BREAKFAST("Breakfast", Pastel.MINT),
    LUNCH("Lunch", Pastel.BLUE),
    SNACKS("Snacks", Pastel.PEACH),
    DINNER("Dinner", Pastel.LILAC),
}

@Immutable
data class Meal(
    val type: MealType,
    val name: String,
    val items: List<String>,
    val startMinutes: Int,
    val endMinutes: Int,
) {
    val time: String = "${formatTime(startMinutes)}–${formatTime(endMinutes)}"
    val itemsSummary: String = items.joinToString(", ")

    fun isHappeningAt(minutes: Int): Boolean =
        minutes in startMinutes until endMinutes

    fun isHappeningAt(now: LocalDateTime): Boolean =
        isHappeningAt(now.hour * 60 + now.minute)
}

@Immutable
data class DayMenu(
    val dayOfWeek: DayOfWeek,
    val meals: List<Meal>,
)

class MessMenuRepository(context: Context) {
    private val appContext = context.applicationContext
    private val preferences = appContext.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)

    fun cachedMenuOrEmpty(): Map<DayOfWeek, DayMenu> = processCachedMenu.orEmpty()

    fun loadMenu(): Map<DayOfWeek, DayMenu> {
        val syncedJson = preferences.getString(MENU_JSON_KEY, null)
        synchronized(cacheLock) {
            if (syncedJson != null) {
                if (syncedJson == cachedSyncedJson) {
                    processCachedMenu?.let { return it }
                }
                val parsed = parseMenuJson(syncedJson)
                if (parsed.isNotEmpty()) {
                    cachedSyncedJson = syncedJson
                    processCachedMenu = parsed
                    return parsed
                }
            } else if (cachedSyncedJson == null) {
                processCachedMenu?.let { return it }
            }

            val bundled = loadBundledMenu()
            if (bundled.isNotEmpty()) {
                cachedSyncedJson = null
                processCachedMenu = bundled
            }
            return bundled
        }
    }

    fun saveMenuJson(json: String): Boolean {
        val parsed = parseMenuJson(json)
        if (parsed.isEmpty()) return false
        preferences.edit().putString(MENU_JSON_KEY, json).apply()
        synchronized(cacheLock) {
            cachedSyncedJson = json
            processCachedMenu = parsed
        }
        return true
    }

    private fun loadBundledMenu(): Map<DayOfWeek, DayMenu> {
        return try {
            val inputStream = appContext.resources.openRawResource(R.raw.mess_menu)
            val jsonString = InputStreamReader(inputStream).use { it.readText() }
            parseMenuJson(jsonString)
        } catch (e: Exception) {
            e.printStackTrace()
            emptyMap()
        }
    }

    private fun parseMenuJson(jsonString: String): Map<DayOfWeek, DayMenu> {
        val menuMap = HashMap<DayOfWeek, DayMenu>(7)
        try {
            val rootArray = JSONArray(jsonString)

            for (i in 0 until rootArray.length()) {
                val dayObject = rootArray.optJSONObject(i) ?: continue
                val dayInt = dayObject.optInt("day", -1)

                // map JS day (0=Sun, 1=Mon...6=Sat) to DayOfWeek
                val dayOfWeek = when (dayInt) {
                    0 -> DayOfWeek.SUNDAY
                    1 -> DayOfWeek.MONDAY
                    2 -> DayOfWeek.TUESDAY
                    3 -> DayOfWeek.WEDNESDAY
                    4 -> DayOfWeek.THURSDAY
                    5 -> DayOfWeek.FRIDAY
                    6 -> DayOfWeek.SATURDAY
                    else -> continue
                }

                val mealsArray = dayObject.optJSONArray("meals") ?: continue
                val mealsList = ArrayList<Meal>(mealsArray.length())

                for (j in 0 until mealsArray.length()) {
                    val mealObject = mealsArray.optJSONObject(j) ?: continue
                    val type = when (mealObject.optString("type")) {
                        "breakfast" -> MealType.BREAKFAST
                        "lunch" -> MealType.LUNCH
                        "snacks" -> MealType.SNACKS
                        "dinner" -> MealType.DINNER
                        else -> continue
                    }

                    val name = mealObject.optString("name")
                    val itemsArray = mealObject.optJSONArray("items")
                    val items = if (itemsArray != null) {
                        ArrayList<String>(itemsArray.length()).apply {
                            for (k in 0 until itemsArray.length()) {
                                add(itemsArray.optString(k))
                            }
                        }
                    } else {
                        emptyList()
                    }

                    val startMinutes = parseMinutes(mealObject.optString("startTime")) ?: continue
                    val endMinutes = parseMinutes(mealObject.optString("endTime")) ?: continue

                    mealsList.add(
                        Meal(
                            type = type,
                            name = name,
                            items = items,
                            startMinutes = startMinutes,
                            endMinutes = endMinutes,
                        ),
                    )
                }

                menuMap[dayOfWeek] = DayMenu(dayOfWeek, mealsList)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }

        return menuMap
    }

    private fun parseMinutes(value: String): Int? {
        val colonIndex = value.indexOf(':')
        if (colonIndex <= 0 || colonIndex == value.lastIndex) return null
        val hour = value.substring(0, colonIndex).toIntOrNull() ?: return null
        val minute = value.substring(colonIndex + 1).toIntOrNull() ?: return null
        if (hour !in 0..23 || minute !in 0..59) return null
        return hour * 60 + minute
    }

    companion object {
        private const val PREFERENCES_NAME = "bunkialo-wear-mess-menu"
        private const val MENU_JSON_KEY = "menu_json"
        private val cacheLock = Any()

        @Volatile
        private var cachedSyncedJson: String? = null

        @Volatile
        private var processCachedMenu: Map<DayOfWeek, DayMenu>? = null

        fun prewarm(context: Context) {
            context.applicationContext.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
        }
    }
}

private fun formatTime(minutes: Int): String {
    val hour = minutes / 60
    val minute = minutes % 60
    val hour12 = when {
        hour == 0 -> 12
        hour > 12 -> hour - 12
        else -> hour
    }
    return if (minute < 10) "$hour12:0$minute" else "$hour12:$minute"
}

fun currentOrNextMeal(
    now: LocalDateTime,
    menu: Map<DayOfWeek, DayMenu>,
): Pair<Meal?, Meal?> {
    val todayMenu = menu[now.dayOfWeek] ?: return null to null
    val nowMinutes = now.hour * 60 + now.minute

    var current: Meal? = null
    var next: Meal? = null

    for (meal in todayMenu.meals) {
        if (meal.isHappeningAt(nowMinutes)) {
            current = meal
        } else if (meal.startMinutes > nowMinutes && next == null) {
            next = meal
        }
    }

    if (current == null && next == null) {
        val tomorrow = now.plusDays(1).dayOfWeek
        next = menu[tomorrow]?.meals?.firstOrNull()
    }

    return current to next
}

fun focusedMealForToday(
    now: LocalDateTime,
    menu: Map<DayOfWeek, DayMenu>,
): Meal? {
    val meals = menu[now.dayOfWeek]?.meals.orEmpty()
    val minutes = now.hour * 60 + now.minute
    return meals.firstOrNull { it.isHappeningAt(minutes) }
        ?: meals.firstOrNull { it.startMinutes > minutes }
        ?: meals.lastOrNull()
}
