package com.codialo.bunkialo.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.Icon
import com.codialo.bunkialo.R

/** Round button at the bottom centre that switches between classes and the mess menu. */
@Composable
fun ScreenModeToggle(
    isMessSelected: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .size(40.dp)
            .clip(CircleShape)
            .background(MicaPalette.FrostButton)
            .clickable(role = Role.Button, onClick = onToggle),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            painter = painterResource(
                if (isMessSelected) R.drawable.ic_class_schedule_24 else R.drawable.ic_restaurant_24,
            ),
            contentDescription = if (isMessSelected) "Show classes" else "Show mess menu",
            tint = MicaPalette.TextPrimary,
            modifier = Modifier.size(18.dp),
        )
    }
}

/** Scaffold padding plus room for the last item to scroll above the toggle. */
fun PaddingValues.withToggleClearance(): PaddingValues = PaddingValues(
    top = calculateTopPadding(),
    bottom = calculateBottomPadding() + 40.dp,
)
