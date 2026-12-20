package com.codialo.bunkialo.mess

import androidx.compose.foundation.background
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
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.platform.LocalScrollCaptureInProgress
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.hierarchicalFocusGroup
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnState
import androidx.wear.compose.material3.Icon
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.ScrollIndicator
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import com.codialo.bunkialo.R
import com.codialo.bunkialo.schedule.TimetableDay
import com.codialo.bunkialo.ui.CardHighlight
import com.codialo.bunkialo.ui.MicaCardContainer
import com.codialo.bunkialo.ui.MicaPalette
import com.codialo.bunkialo.ui.MicaStatusBadge
import java.time.DayOfWeek
import java.time.LocalDateTime

@Composable
fun MessMenuScreen(
    pagerState: PagerState,
    now: LocalDateTime,
    menu: Map<DayOfWeek, DayMenu>,
    focusTrigger: Int,
    dayHeader: @Composable (TimetableDay) -> Unit,
) {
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
            DayMessMenu(
                day = day,
                now = now,
                menu = menu,
                focusTrigger = focusTrigger,
                dayHeader = { dayHeader(day) },
            )
        }
    }
}

@Composable
private fun DayMessMenu(
    day: TimetableDay,
    now: LocalDateTime,
    menu: Map<DayOfWeek, DayMenu>,
    focusTrigger: Int,
    dayHeader: @Composable () -> Unit,
) {
    val nowMinuteKey = now.dayOfWeek.value * 1440 + now.hour * 60 + now.minute
    val isToday = day.dayOfWeek == now.dayOfWeek
    val meals = remember(day, menu) { menu[day.dayOfWeek]?.meals.orEmpty() }
    val mealFocus = remember(day, nowMinuteKey, menu) {
        if (!isToday) {
            MessDayFocus(currentMeal = null, nextMeal = null, focusedMeal = null, focusedIndex = -1)
        } else {
            val nowMinutes = now.hour * 60 + now.minute
            val current = currentOrNextMeal(now, menu).first
            val next = if (current == null) meals.firstOrNull { it.startMinutes > nowMinutes } else null
            val focused = focusedMealForToday(now, menu)
            MessDayFocus(
                currentMeal = current,
                nextMeal = next,
                focusedMeal = focused,
                focusedIndex = meals.indexOf(focused),
            )
        }
    }

    val initialListIndex = if (mealFocus.focusedIndex >= 0) mealFocus.focusedIndex + 1 else 0
    val listState = remember(day) {
        TransformingLazyColumnState(initialAnchorItemIndex = initialListIndex)
    }
    var expandedMealType by remember(day) {
        mutableStateOf<MealType?>(null)
    }
    var handledFocusTrigger by remember(day) {
        mutableIntStateOf(focusTrigger)
    }

    LaunchedEffect(focusTrigger) {
        if (focusTrigger != handledFocusTrigger) {
            handledFocusTrigger = focusTrigger
            expandedMealType = null
            listState.scrollToItem(initialListIndex)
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
            contentPadding = contentPadding,
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 10.dp),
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

            meals.forEach { meal ->
                item(key = meal.type.name, contentType = "meal") {
                    val highlight = when {
                        isToday && meal == mealFocus.currentMeal -> CardHighlight.NOW
                        isToday && meal == mealFocus.nextMeal -> CardHighlight.NEXT
                        else -> CardHighlight.NONE
                    }
                    val isExpanded = expandedMealType == meal.type

                    MealCard(
                        meal = meal,
                        highlight = highlight,
                        isExpanded = isExpanded,
                        transformationSpec = transformationSpec,
                        modifier = Modifier.transformedHeight(this, transformationSpec),
                        onClick = {
                            expandedMealType = if (isExpanded) null else meal.type
                        },
                    )
                }
            }

            if (meals.isEmpty()) {
                item(key = "empty", contentType = "empty") {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 32.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = "No menu available",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MicaPalette.TextMuted,
                        )
                    }
                }
            }
        }
    }
}

private data class MessDayFocus(
    val currentMeal: Meal?,
    val nextMeal: Meal?,
    val focusedMeal: Meal?,
    val focusedIndex: Int,
)

@Composable
private fun TransformingLazyColumnItemScope.MealCard(
    meal: Meal,
    highlight: CardHighlight,
    isExpanded: Boolean,
    transformationSpec: TransformationSpec,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val tone = MicaPalette.forPastel(meal.type.pastel)

    MicaCardContainer(
        tone = tone,
        highlight = highlight,
        transformationSpec = transformationSpec,
        modifier = modifier,
        onClick = onClick,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 13.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.Top,
        ) {
            Box(
                modifier = Modifier
                    .padding(top = 2.dp)
                    .width(3.dp)
                    .height(if (isExpanded) 42.dp else 36.dp)
                    .background(tone.accent, MicaPalette.PillShape),
            )
            Column(modifier = Modifier.weight(1f)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(7.dp),
                    ) {
                        Text(
                            text = meal.name,
                            color = MicaPalette.TextPrimary,
                            fontWeight = FontWeight.SemiBold,
                            style = MaterialTheme.typography.titleMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        MicaStatusBadge(highlight = highlight)
                    }
                    Icon(
                        painter = painterResource(
                            if (isExpanded) R.drawable.ic_chevron_up_24 else R.drawable.ic_chevron_down_24,
                        ),
                        contentDescription = if (isExpanded) "Collapse" else "Expand",
                        tint = MicaPalette.TextMuted,
                        modifier = Modifier.size(15.dp),
                    )
                }

                Text(
                    text = meal.time,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Medium,
                    color = MicaPalette.TextTime,
                )

                if (isExpanded) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(0.75.dp)
                            .background(MicaPalette.Hairline),
                    )
                    Spacer(modifier = Modifier.height(5.dp))
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(3.dp),
                    ) {
                        meal.items.forEach { item ->
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(7.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(4.dp)
                                        .background(tone.accent, CircleShape),
                                )
                                Text(
                                    text = item,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MicaPalette.TextPrimary,
                                    fontWeight = FontWeight.Normal,
                                )
                            }
                        }
                    }
                } else {
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = meal.itemsSummary,
                        style = MaterialTheme.typography.bodySmall,
                        color = MicaPalette.TextSecondary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}
