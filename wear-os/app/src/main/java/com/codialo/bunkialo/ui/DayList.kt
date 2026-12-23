package com.codialo.bunkialo.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalScrollCaptureInProgress
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnScope
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnState
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.ScrollIndicator

/** One day's list, shared by classes and the mess menu, with the mode button below it. */
@Composable
fun DayList(
    listState: TransformingLazyColumnState,
    roundFit: RoundFit,
    dayHeader: @Composable () -> Unit,
    modeToggle: @Composable (TransformingLazyColumnState) -> Unit,
    items: TransformingLazyColumnScope.() -> Unit,
) {
    ScreenScaffold(
        scrollState = listState,
        edgeButton = { modeToggle(listState) },
        scrollIndicator = {
            if (!LocalScrollCaptureInProgress.current) {
                ScrollIndicator(state = listState, modifier = Modifier.align(Alignment.CenterEnd))
            }
        },
    ) { contentPadding ->
        TransformingLazyColumn(
            state = listState,
            contentPadding = contentPadding,
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            item(key = "header", contentType = "header") {
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Box(modifier = roundFit.modifier(this@item)) { dayHeader() }
                }
            }
            items()
        }
    }
}
