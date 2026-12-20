package com.codialo.bunkialo.presentation.theme

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.wear.compose.material3.ColorScheme
import androidx.wear.compose.material3.MaterialTheme
import com.codialo.bunkialo.ui.MicaPalette

private val MicaBlackColorScheme = ColorScheme(
    primary = Color(0xFFE6E6E6),
    onPrimary = Color(0xFF0E0E0E),
    primaryContainer = Color(0xFF222222),
    onPrimaryContainer = Color(0xFFF2F2F2),
    secondary = Color(0xFFC8C8C8),
    onSecondary = Color(0xFF141414),
    secondaryContainer = Color(0xFF1E1E1E),
    onSecondaryContainer = Color(0xFFEEEEEE),
    tertiary = Color(0xFF7AD1A8),
    onTertiary = Color(0xFF0A1D14),
    background = MicaPalette.CanvasBackground,
    onBackground = MicaPalette.TextPrimary,
    surfaceContainerLow = Color(0xFF0F0F0F),
    surfaceContainer = Color(0xFF141414),
    surfaceContainerHigh = Color(0xFF1C1C1C),
    onSurface = MicaPalette.TextPrimary,
    onSurfaceVariant = MicaPalette.TextSecondary,
    outline = Color(0x28FFFFFF),
    outlineVariant = Color(0x16FFFFFF),
)

@Composable
fun BunkialoTheme(
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = MicaBlackColorScheme,
        content = content,
    )
}
