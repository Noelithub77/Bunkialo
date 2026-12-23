package com.codialo.bunkialo.ui

import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.scrollable
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberOverscrollEffect
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnState
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.Icon
import com.codialo.bunkialo.R

/** Button below the list, curved to the screen edge, that switches between classes and the mess menu. */
@Composable
fun ScreenModeToggle(
    isMessSelected: Boolean,
    onToggle: () -> Unit,
    listState: TransformingLazyColumnState,
) {
    EdgeButton(
        onClick = onToggle,
        buttonSize = EdgeButtonSize.ExtraSmall,
        colors = ButtonDefaults.buttonColors(
            containerColor = MicaPalette.FrostButton,
            contentColor = MicaPalette.TextPrimary,
        ),
        // Lets a scroll that starts on the button move the list.
        modifier = Modifier.scrollable(
            state = listState,
            orientation = Orientation.Vertical,
            reverseDirection = true,
            overscrollEffect = rememberOverscrollEffect(),
        ),
    ) {
        Icon(
            painter = painterResource(
                if (isMessSelected) R.drawable.ic_class_schedule_24 else R.drawable.ic_restaurant_24,
            ),
            contentDescription = if (isMessSelected) "Show classes" else "Show mess menu",
            modifier = Modifier.size(18.dp),
        )
    }
}
