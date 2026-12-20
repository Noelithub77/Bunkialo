package com.codialo.bunkialo.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.Icon
import com.codialo.bunkialo.R

@Composable
fun ScreenModeToggle(
    isMessSelected: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .size(36.dp)
            .clip(CircleShape)
            .semantics {
                contentDescription = if (isMessSelected) "Show classes" else "Show mess menu"
            }
            .clickable(role = Role.Button, onClick = onToggle),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .size(27.dp)
                .clip(CircleShape)
                .background(MicaPalette.MatteSurface)
                .border(
                    width = 0.65.dp,
                    color = MicaPalette.MatteBorder,
                    shape = CircleShape,
                ),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                painter = painterResource(
                    if (isMessSelected) R.drawable.ic_class_schedule_24 else R.drawable.ic_restaurant_24,
                ),
                contentDescription = null,
                tint = MicaPalette.TextTime,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}
