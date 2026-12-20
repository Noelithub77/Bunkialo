package com.codialo.bunkialo.presentation

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.KeyEvent
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalScrollCaptureInProgress
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.wear.compose.foundation.hierarchicalFocusGroup
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnState
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.Icon
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.ScrollIndicator
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import androidx.wear.remote.interactions.RemoteActivityHelper
import com.codialo.bunkialo.R
import com.codialo.bunkialo.mess.DayMenu
import com.codialo.bunkialo.mess.MessMenuRepository
import com.codialo.bunkialo.mess.MessMenuScreen
import com.codialo.bunkialo.mess.currentOrNextMeal
import com.codialo.bunkialo.presentation.theme.BunkialoTheme
import com.codialo.bunkialo.schedule.ScheduledEvent
import com.codialo.bunkialo.schedule.TimetableDay
import com.codialo.bunkialo.schedule.TimetableEvent
import com.codialo.bunkialo.schedule.WearTimetableData
import com.codialo.bunkialo.schedule.WearTimetableRepository
import com.codialo.bunkialo.schedule.importLatestSync
import com.codialo.bunkialo.schedule.WearTimetableSource
import com.codialo.bunkialo.schedule.breakLabelBetween
import com.codialo.bunkialo.schedule.complicationEvent
import com.codialo.bunkialo.schedule.events
import com.codialo.bunkialo.schedule.focusedEventForToday
import com.codialo.bunkialo.schedule.nextScheduledEvent
import com.codialo.bunkialo.ui.CardHighlight
import com.codialo.bunkialo.ui.DayHeader
import com.codialo.bunkialo.ui.AmbientGlow
import com.codialo.bunkialo.ui.MicaCardContainer
import com.codialo.bunkialo.ui.MicaPalette
import com.codialo.bunkialo.ui.MicaStatusBadge
import com.codialo.bunkialo.ui.ScreenModeToggle
import com.codialo.bunkialo.ui.withToggleClearance
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.DayOfWeek
import java.time.LocalDateTime
import java.util.concurrent.Executors

private val remoteActivityExecutor = Executors.newSingleThreadExecutor()

class MainActivity : ComponentActivity() {
    private val timetableLaunchRequest = mutableStateOf<TimetableLaunchRequest?>(null)
    private var timetableLaunchRequestId = 0
    private val openingId = mutableIntStateOf(0)
    private val modeToggleId = mutableIntStateOf(0)
    private var pendingNewIntentOpening = false

    override fun onCreate(savedInstanceState: Bundle?) {
        // Kick off SharedPreferences async loads before splash/Compose init so data load is non-blocking.
        WearTimetableRepository.prewarm(applicationContext)
        MessMenuRepository.prewarm(applicationContext)
        installSplashScreen()
        super.onCreate(savedInstanceState)
        recordTimetableLaunchRequest(intent)
        setContent {
            TimetableApp(
                launchRequest = timetableLaunchRequest.value,
                openingId = openingId.intValue,
                modeToggleId = modeToggleId.intValue,
            )
        }
    }

    override fun onStart() {
        super.onStart()
        if (pendingNewIntentOpening) {
            // onNewIntent already incremented openingId for this foreground transition.
            pendingNewIntentOpening = false
        } else {
            openingId.intValue += 1
        }
    }

    override fun onStop() {
        super.onStop()
        pendingNewIntentOpening = false
        // A complication target applies only to the opening that received it.
        timetableLaunchRequest.value = null
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        recordTimetableLaunchRequest(intent)
        pendingNewIntentOpening = !lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.STARTED)
        openingId.intValue += 1
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_STEM_1) return true
        return super.onKeyDown(keyCode, event)
    }

    override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_STEM_1) {
            if (event?.isCanceled == false) modeToggleId.intValue += 1
            return true
        }
        return super.onKeyUp(keyCode, event)
    }

    private fun recordTimetableLaunchRequest(intent: Intent) {
        val nextRequestId = timetableLaunchRequestId + 1
        timetableLaunchRequestId = nextRequestId
        timetableLaunchRequest.value = TimetableLaunchRequest.fromIntent(intent, nextRequestId)
    }
}

private fun pageForDay(currentPage: Int, dayOrdinal: Int): Int {
    val pageCount = TimetableDay.entries.size
    return currentPage - (currentPage % pageCount) + dayOrdinal
}

private fun shouldDefaultToMess(
    launchRequest: TimetableLaunchRequest?,
    day: TimetableDay,
    timetable: WearTimetableData,
): Boolean =
    launchRequest == null &&
        (day == TimetableDay.SATURDAY || day == TimetableDay.SUNDAY) &&
        day.events(timetable.timetable).isEmpty()

@Composable
private fun TimetableApp(
    launchRequest: TimetableLaunchRequest?,
    openingId: Int,
    modeToggleId: Int,
) {
    BunkialoTheme {
        AppScaffold {
            val context = LocalContext.current
            val repository = remember(context) { WearTimetableRepository(context) }
            val messRepository = remember(context) { MessMenuRepository(context) }

            var now by remember { mutableStateOf(LocalDateTime.now()) }
            var timetable by remember { mutableStateOf(repository.load()) }

            val initialDay = remember {
                launchRequest?.day?.ordinal
                    ?: TimetableDay.entries.indexOfFirst { it.dayOfWeek == now.dayOfWeek }
            }
            val initiallyShowMess = remember {
                shouldDefaultToMess(launchRequest, TimetableDay.entries[initialDay], timetable)
            }
            // Avoid parsing mess_menu.json on the critical launch path when opening Classes (e.g. from complication).
            var messMenu by remember {
                mutableStateOf(
                    if (initiallyShowMess) messRepository.loadMenu() else messRepository.cachedMenuOrEmpty(),
                )
            }
            LaunchedEffect(messRepository) {
                if (messMenu.isEmpty()) {
                    messMenu = withContext(Dispatchers.IO) { messRepository.loadMenu() }
                }
            }

            var isMessSelected by remember { mutableStateOf(initiallyShowMess) }
            var previousMessSelected by remember { mutableStateOf(initiallyShowMess) }
            var handledOpeningId by remember { mutableIntStateOf(openingId) }
            var handledModeToggleId by remember { mutableIntStateOf(modeToggleId) }
            var classFocusRequest by remember { mutableStateOf(launchRequest) }
            var internalClassFocusId by remember { mutableIntStateOf(0) }
            var messFocusId by remember { mutableIntStateOf(0) }

            val middlePage = Int.MAX_VALUE / 2
            val firstPage = middlePage - (middlePage % TimetableDay.entries.size) + initialDay
            val pagerState = rememberPagerState(
                initialPage = firstPage,
                pageCount = { Int.MAX_VALUE },
            )
            val messPagerState = rememberPagerState(
                initialPage = firstPage,
                pageCount = { Int.MAX_VALUE },
            )
            val coroutineScope = rememberCoroutineScope()

            // Reopen / new intent: reset to today or complication target without tearing down the UI tree.
            LaunchedEffect(openingId) {
                if (openingId == handledOpeningId) return@LaunchedEffect
                handledOpeningId = openingId

                val openTime = LocalDateTime.now()
                val loadedTimetable = repository.load()
                val latestMenu = messRepository.loadMenu()
                now = openTime
                timetable = loadedTimetable
                if (latestMenu !== messMenu) {
                    messMenu = latestMenu
                }

                val today = TimetableDay.entries.first { it.dayOfWeek == openTime.dayOfWeek }
                val targetDay = launchRequest?.day ?: today
                val showMess = shouldDefaultToMess(launchRequest, targetDay, loadedTimetable)

                previousMessSelected = showMess
                isMessSelected = showMess

                if (launchRequest != null) {
                    classFocusRequest = launchRequest
                } else {
                    internalClassFocusId -= 1
                    classFocusRequest = TimetableLaunchRequest(
                        requestId = internalClassFocusId,
                        day = targetDay,
                        startMinutes = null,
                    )
                }
                messFocusId += 1

                val targetTimetablePage = pageForDay(pagerState.currentPage, targetDay.ordinal)
                val targetMessPage = pageForDay(messPagerState.currentPage, targetDay.ordinal)
                if (pagerState.currentPage != targetTimetablePage) {
                    pagerState.scrollToPage(targetTimetablePage)
                }
                if (messPagerState.currentPage != targetMessPage) {
                    messPagerState.scrollToPage(targetMessPage)
                }
            }

            // Hardware lower button toggle.
            LaunchedEffect(modeToggleId) {
                if (modeToggleId != handledModeToggleId) {
                    handledModeToggleId = modeToggleId
                    isMessSelected = !isMessSelected
                }
            }

            // Pick up a phone sync that arrived before install or while the app was closed.
            LaunchedEffect(openingId) {
                val imported = withContext(Dispatchers.IO) { importLatestSync(context) }
                if (imported) {
                    timetable = repository.load()
                    messMenu = withContext(Dispatchers.IO) { messRepository.loadMenu() }
                }
            }

            // Keep time & timetable fresh without re-parsing unchanged payloads.
            LaunchedEffect(Unit) {
                while (true) {
                    delay(30_000)
                    now = LocalDateTime.now()
                    val latest = repository.load()
                    if (latest !== timetable) {
                        timetable = latest
                    }
                    val latestMenu = messRepository.loadMenu()
                    if (latestMenu !== messMenu) {
                        messMenu = latestMenu
                    }
                }
            }

            // Mode switch: refocus target day & item without tearing down pagers.
            LaunchedEffect(isMessSelected) {
                if (isMessSelected == previousMessSelected) return@LaunchedEffect
                previousMessSelected = isMessSelected

                val switchTime = LocalDateTime.now()
                val loadedTimetable = repository.load()
                val latestMenu = messRepository.loadMenu()
                now = switchTime
                if (loadedTimetable !== timetable) {
                    timetable = loadedTimetable
                }
                if (latestMenu !== messMenu) {
                    messMenu = latestMenu
                }

                val today = TimetableDay.entries.first { it.dayOfWeek == switchTime.dayOfWeek }
                if (isMessSelected) {
                    messFocusId += 1
                    val targetPage = pageForDay(messPagerState.currentPage, today.ordinal)
                    if (messPagerState.currentPage != targetPage) {
                        messPagerState.scrollToPage(targetPage)
                    }
                } else {
                    val target = complicationEvent(switchTime, loadedTimetable.timetable)
                    val targetDay = target?.day ?: today
                    // A fresh request also resets the class anchor when the day is unchanged.
                    internalClassFocusId -= 1
                    classFocusRequest = TimetableLaunchRequest(
                        requestId = internalClassFocusId,
                        day = targetDay,
                        startMinutes = target?.event?.startMinutes,
                    )
                    val targetPage = pageForDay(pagerState.currentPage, targetDay.ordinal)
                    if (pagerState.currentPage != targetPage) {
                        pagerState.scrollToPage(targetPage)
                    }
                }
            }

            val onPreviousMessDay = remember(messPagerState, coroutineScope) {
                {
                    coroutineScope.launch {
                        messPagerState.animateScrollToPage(messPagerState.currentPage - 1)
                    }
                    Unit
                }
            }
            val onNextMessDay = remember(messPagerState, coroutineScope) {
                {
                    coroutineScope.launch {
                        messPagerState.animateScrollToPage(messPagerState.currentPage + 1)
                    }
                    Unit
                }
            }
            val onPreviousTimetableDay = remember(pagerState, coroutineScope) {
                {
                    coroutineScope.launch {
                        pagerState.animateScrollToPage(pagerState.currentPage - 1)
                    }
                    Unit
                }
            }
            val onNextTimetableDay = remember(pagerState, coroutineScope) {
                {
                    coroutineScope.launch {
                        pagerState.animateScrollToPage(pagerState.currentPage + 1)
                    }
                    Unit
                }
            }
            val onResetTimetable = remember(repository) {
                {
                    timetable = repository.resetToTemplate()
                }
            }
            val onToggleMode = remember {
                {
                    isMessSelected = !isMessSelected
                }
            }

            BackHandler(onBack = onToggleMode)

            val glowColor = remember(isMessSelected, now, timetable, messMenu) {
                ambientGlowColor(isMessSelected, now, timetable, messMenu)
            }

            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MicaPalette.CanvasBackground),
            ) {
                glowColor?.let { AmbientGlow(color = it) }
                if (isMessSelected) {
                    val activeMenu = messMenu.ifEmpty {
                        messRepository.loadMenu().also { messMenu = it }
                    }
                    MessMenuScreen(
                        pagerState = messPagerState,
                        now = now,
                        menu = activeMenu,
                        focusTrigger = messFocusId,
                        dayHeader = { day ->
                            DayHeader(
                                day = day,
                                onPreviousDay = onPreviousMessDay,
                                onNextDay = onNextMessDay,
                            )
                        },
                    )
                } else {
                    HorizontalPager(
                        state = pagerState,
                        modifier = Modifier
                            .fillMaxSize()
                            .clipToBounds(),
                    ) { page ->
                        val day = TimetableDay.entries[page % TimetableDay.entries.size]
                        val isActivePage by remember(pagerState, page) {
                            derivedStateOf { pagerState.currentPage == page }
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .hierarchicalFocusGroup(active = isActivePage),
                        ) {
                            DaySchedule(
                                day = day,
                                now = now,
                                timetable = timetable,
                                launchRequest = classFocusRequest,
                                canResetTimetable = timetable.source != WearTimetableSource.TEMPLATE,
                                onResetTimetable = onResetTimetable,
                                dayHeader = {
                                    DayHeader(
                                        day = day,
                                        onPreviousDay = onPreviousTimetableDay,
                                        onNextDay = onNextTimetableDay,
                                    )
                                },
                            )
                        }
                    }
                }

                // Subtle frosted top scrim keeps TimeText legible over scrolled cards.
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(34.dp)
                        .align(Alignment.TopCenter)
                        .background(MicaPalette.TopScrimBrush),
                )

                ScreenModeToggle(
                    isMessSelected = isMessSelected,
                    onToggle = onToggleMode,
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(bottom = 10.dp),
                )
            }
        }
    }
}

private fun openTimetableEditorOnPhone(context: Context) {
    val intent = Intent(
        Intent.ACTION_VIEW,
        Uri.parse("bunkialo://timetable?wear=1"),
    ).addCategory(Intent.CATEGORY_BROWSABLE)

    RemoteActivityHelper(context, remoteActivityExecutor)
        .startRemoteActivity(intent, null)
}

private fun ambientGlowColor(
    isMessSelected: Boolean,
    now: LocalDateTime,
    timetable: WearTimetableData,
    messMenu: Map<DayOfWeek, DayMenu>,
): Color? {
    val pastel = if (isMessSelected) {
        val (current, next) = currentOrNextMeal(now, messMenu)
        (current ?: next)?.type?.pastel
    } else {
        val today = TimetableDay.entries.first { it.dayOfWeek == now.dayOfWeek }
        today.events(timetable.timetable).firstOrNull { it.isHappeningAt(now) }?.course?.pastel
            ?: nextScheduledEvent(now, timetable.timetable)?.takeIf { it.day == today }?.event?.course?.pastel
    }
    return pastel?.let { MicaPalette.forPastel(it).accent }
}

private data class DayScheduleFocus(
    val currentEventIndex: Int,
    val focusEventIndex: Int,
    val nextPeriod: ScheduledEvent?,
)

@Composable
private fun DaySchedule(
    day: TimetableDay,
    now: LocalDateTime,
    timetable: WearTimetableData,
    launchRequest: TimetableLaunchRequest?,
    canResetTimetable: Boolean,
    onResetTimetable: () -> Unit,
    dayHeader: @Composable () -> Unit,
) {
    val context = LocalContext.current
    val events = remember(day, timetable) { day.events(timetable.timetable) }
    val isToday = day.dayOfWeek == now.dayOfWeek
    // Key at 30-second granularity so class midpoint highlighting stays accurate without unnecessary churn.
    val nowHalfMinuteKey = now.dayOfWeek.value * 2880 + now.hour * 120 + now.minute * 2 + (now.second / 30)

    val focus = remember(day, nowHalfMinuteKey, timetable) {
        val currentIdx = events.indexOfFirst { it.isHappeningAt(now) }
        val focusIdx = if (isToday) events.indexOf(focusedEventForToday(now, timetable.timetable)) else -1
        val todayEvents = TimetableDay.entries.firstOrNull { it.dayOfWeek == now.dayOfWeek }
            ?.events(timetable.timetable)
            .orEmpty()
        val hasOngoingClass = todayEvents.any { it.isHappeningAt(now) }
        val next = if (hasOngoingClass) null else nextScheduledEvent(now, timetable.timetable)
        DayScheduleFocus(
            currentEventIndex = currentIdx,
            focusEventIndex = focusIdx,
            nextPeriod = next,
        )
    }

    val targetEventIndex = remember(day, launchRequest, focus, events) {
        val requestedIndex = if (launchRequest?.day == day) {
            launchRequest.startMinutes?.let { startMinutes ->
                events.indexOfFirst { it.startMinutes == startMinutes }
            } ?: -1
        } else {
            -1
        }
        when {
            requestedIndex >= 0 -> requestedIndex
            focus.focusEventIndex >= 0 -> focus.focusEventIndex
            focus.currentEventIndex >= 0 -> focus.currentEventIndex
            isToday -> events.lastIndex
            focus.nextPeriod?.day == day -> events.indexOf(focus.nextPeriod.event)
            else -> if (events.isEmpty()) -1 else 0
        }
    }
    val targetListIndex = remember(events, targetEventIndex) {
        lazyListIndexForEvent(events, targetEventIndex)
    }

    val listState = remember(day) {
        TransformingLazyColumnState(initialAnchorItemIndex = targetListIndex)
    }
    var handledRequestId by remember(day) {
        mutableIntStateOf(launchRequest?.requestId ?: Int.MIN_VALUE)
    }

    LaunchedEffect(launchRequest?.requestId) {
        val requestId = launchRequest?.requestId ?: Int.MIN_VALUE
        if (requestId != handledRequestId) {
            handledRequestId = requestId
            listState.scrollToItem(targetListIndex)
        }
    }

    val transformationSpec = rememberTransformationSpec()

    ScreenScaffold(
        scrollState = listState,
        scrollIndicator = {
            if (!LocalScrollCaptureInProgress.current) {
                ScrollIndicator(
                    state = listState,
                    modifier = Modifier
                        .align(Alignment.CenterEnd)
                        .padding(end = 6.dp),
                )
            }
        },
    ) { contentPadding ->
        TransformingLazyColumn(
            state = listState,
            contentPadding = contentPadding.withToggleClearance(),
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            item(key = "header", contentType = "header") {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp, bottom = 2.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    dayHeader()
                }
            }

            if (events.isEmpty()) {
                item(key = "empty", contentType = "empty") {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 32.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = if (isToday) "No classes scheduled today" else "No classes scheduled",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MicaPalette.TextMuted,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            }

            events.forEachIndexed { index, event ->
                if (index > 0) {
                    breakLabelBetween(events[index - 1], event)?.let { label ->
                        item(key = "break_$index", contentType = "break") {
                            BreakLabel(label)
                        }
                    }
                }
                item(
                    key = "${event.course.id}_${event.startMinutes}_${event.endMinutes}_$index",
                    contentType = "class",
                ) {
                    val highlight = when {
                        isToday && index == focus.currentEventIndex -> CardHighlight.NOW
                        focus.nextPeriod?.day == day && focus.nextPeriod.event == event -> CardHighlight.NEXT
                        else -> CardHighlight.NONE
                    }
                    TimetableCard(
                        event = event,
                        highlight = highlight,
                        transformationSpec = transformationSpec,
                        modifier = Modifier.transformedHeight(this, transformationSpec),
                    )
                }
            }

            item(key = "edit_action", contentType = "footer") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
                ) {
                    FooterPill(
                        icon = R.drawable.ic_edit_24,
                        label = "Edit on phone",
                        onClick = { openTimetableEditorOnPhone(context) },
                    )
                    if (canResetTimetable) {
                        FooterPill(
                            icon = R.drawable.ic_reset_24,
                            label = "Reset",
                            onClick = onResetTimetable,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun FooterPill(icon: Int, label: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .clip(MicaPalette.PillShape)
            .background(MicaPalette.FrostSurface)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Icon(
            painter = painterResource(icon),
            contentDescription = null,
            tint = MicaPalette.TextSecondary,
            modifier = Modifier.size(12.dp),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MicaPalette.TextSecondary,
        )
    }
}

private fun lazyListIndexForEvent(
    events: List<TimetableEvent>,
    eventIndex: Int,
): Int {
    if (eventIndex < 0) return 0

    val breakCount = (1..eventIndex).count { index ->
        breakLabelBetween(events[index - 1], events[index]) != null
    }
    return 1 + eventIndex + breakCount
}

@Composable
private fun BreakLabel(label: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 10.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(
            modifier = Modifier
                .weight(1f)
                .height(0.75.dp)
                .background(MicaPalette.Hairline),
        )
        Text(
            text = label,
            color = MicaPalette.TextMuted,
            textAlign = TextAlign.Center,
            style = MaterialTheme.typography.labelSmall,
        )
        Box(
            modifier = Modifier
                .weight(1f)
                .height(0.75.dp)
                .background(MicaPalette.Hairline),
        )
    }
}

@Composable
private fun TransformingLazyColumnItemScope.TimetableCard(
    event: TimetableEvent,
    highlight: CardHighlight,
    transformationSpec: TransformationSpec,
    modifier: Modifier = Modifier,
) {
    val tone = MicaPalette.forPastel(event.course.pastel)

    MicaCardContainer(
        tone = tone,
        highlight = highlight,
        transformationSpec = transformationSpec,
        modifier = modifier,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 13.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = event.course.label,
                        color = MicaPalette.TextPrimary,
                        fontWeight = FontWeight.SemiBold,
                        style = MaterialTheme.typography.titleMedium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                    if (highlight != CardHighlight.NONE) {
                        Spacer(modifier = Modifier.width(6.dp))
                        MicaStatusBadge(highlight = highlight)
                    }
                }
                if (event.course.faculty.isNotBlank()) {
                    Text(
                        text = event.course.faculty,
                        color = MicaPalette.TextSecondary,
                        style = MaterialTheme.typography.bodySmall,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Spacer(modifier = Modifier.height(2.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Text(
                        text = event.time,
                        color = MicaPalette.TextTime,
                        style = MaterialTheme.typography.labelMedium,
                    )
                    if (event.isLab) {
                        Box(
                            modifier = Modifier
                                .clip(MicaPalette.LabChipShape)
                                .background(tone.labChipFill)
                                .padding(horizontal = 5.dp, vertical = 1.dp),
                        ) {
                            Text(
                                text = "LAB",
                                color = tone.accent,
                                fontWeight = FontWeight.SemiBold,
                                letterSpacing = 0.5.sp,
                                style = MaterialTheme.typography.labelSmall,
                            )
                        }
                    }
                }
            }
        }
    }
}
