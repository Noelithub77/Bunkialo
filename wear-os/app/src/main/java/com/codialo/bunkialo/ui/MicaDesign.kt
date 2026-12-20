package com.codialo.bunkialo.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import com.codialo.bunkialo.schedule.Pastel

@Immutable
data class MicaTone(
    val accent: Color,
    val labChipFill: Color,
    val surfaceBrush: Brush,
    val raisedSurfaceBrush: Brush,
)

enum class CardHighlight {
    NOW,
    NEXT,
    NONE,
}

object MicaPalette {
    // Pure black canvas; cards are neutral frosted grey over a soft ambient glow.
    val CanvasBackground = Color.Black
    val TextPrimary = Color(0xFFF3F3F3)
    val TextSecondary = Color(0xFF9E9E9E)
    val TextTime = Color(0xFFD0D0D0)
    val TextMuted = Color(0xFF757575)
    val Hairline = Color(0x18FFFFFF)

    // Translucent white reads as frosted grey over the glow and as plain #1C1C1C over black.
    val FrostSurface = Color(0x1CFFFFFF)
    val FrostSurfaceRaised = Color(0x26FFFFFF)
    // Opaque so scrolling text never shows through the floating toggle.
    val FrostButton = Color(0xFF2A2A2A)

    val NowAccent = Color(0xFF7CD4AB)
    val NextAccent = Color(0xFFBBA2F5)
    private val NowOutline = NowAccent.copy(alpha = 0.7f)
    private val NextOutline = NextAccent.copy(alpha = 0.6f)

    val CardShape = RoundedCornerShape(20.dp)
    val LabChipShape = RoundedCornerShape(6.dp)
    val PillShape = RoundedCornerShape(50)

    val TopScrimBrush: Brush = Brush.verticalGradient(
        colorStops = arrayOf(
            0.0f to Color(0xF2000000),
            0.65f to Color(0x88000000),
            1.0f to Color.Transparent,
        ),
    )

    fun outlineFor(highlight: CardHighlight): Color? = when (highlight) {
        CardHighlight.NOW -> NowOutline
        CardHighlight.NEXT -> NextOutline
        CardHighlight.NONE -> null
    }

    // A faint wash of the course colour fades in from the left edge into frosted grey.
    private fun tone(accent: Color) = MicaTone(
        accent = accent,
        labChipFill = accent.copy(alpha = 0.16f),
        surfaceBrush = Brush.horizontalGradient(
            0f to accent.copy(alpha = 0.22f),
            0.6f to FrostSurface,
        ),
        raisedSurfaceBrush = Brush.horizontalGradient(
            0f to accent.copy(alpha = 0.28f),
            0.6f to FrostSurfaceRaised,
        ),
    )

    private val roseTone = tone(Color(0xFFE8A2B2))
    private val lavenderTone = tone(Color(0xFFC2B1EB))
    private val mintTone = tone(Color(0xFF82D1AE))
    private val blueTone = tone(Color(0xFF9AC5DC))
    private val peachTone = tone(Color(0xFFE7B48E))
    private val yellowTone = tone(Color(0xFFE0CC7E))
    private val lilacTone = tone(Color(0xFFCAACE8))
    private val aquaTone = tone(Color(0xFF7ECDC5))

    fun forPastel(pastel: Pastel): MicaTone = when (pastel) {
        Pastel.ROSE -> roseTone
        Pastel.LAVENDER -> lavenderTone
        Pastel.MINT -> mintTone
        Pastel.BLUE -> blueTone
        Pastel.PEACH -> peachTone
        Pastel.YELLOW -> yellowTone
        Pastel.LILAC -> lilacTone
        Pastel.AQUA -> aquaTone
    }
}

/** Soft glow behind the list so the translucent cards read as frosted glass. */
@Composable
fun AmbientGlow(color: Color, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .drawBehind {
                drawRect(
                    Brush.radialGradient(
                        colors = listOf(color.copy(alpha = 0.13f), Color.Transparent),
                        center = Offset(size.width / 2f, size.height * 0.4f),
                        radius = size.minDimension * 0.55f,
                    ),
                )
            },
    )
}

@Composable
fun TransformingLazyColumnItemScope.MicaCardContainer(
    tone: MicaTone,
    highlight: CardHighlight,
    transformationSpec: TransformationSpec,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable BoxScope.() -> Unit,
) {
    val outline = MicaPalette.outlineFor(highlight)
    val surface = if (outline != null) tone.raisedSurfaceBrush else tone.surfaceBrush
    val outlineModifier = if (outline != null) {
        Modifier.border(width = 1.dp, color = outline, shape = MicaPalette.CardShape)
    } else {
        Modifier
    }
    val interactiveModifier = if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier

    Box(
        modifier = modifier
            .fillMaxWidth()
            .graphicsLayer {
                with(transformationSpec) {
                    applyContainerTransformation(scrollProgress)
                }
                // Avoid per-card offscreen buffers while fully opaque.
                compositingStrategy = if (alpha >= 0.99f) {
                    CompositingStrategy.Auto
                } else {
                    CompositingStrategy.ModulateAlpha
                }
            }
            .clip(MicaPalette.CardShape)
            .background(surface)
            .then(outlineModifier)
            .then(interactiveModifier),
        content = content,
    )
}

@Composable
fun MicaStatusBadge(
    highlight: CardHighlight,
    modifier: Modifier = Modifier,
) {
    if (highlight == CardHighlight.NONE) return
    val isNow = highlight == CardHighlight.NOW
    Text(
        text = if (isNow) "NOW" else "NEXT",
        color = if (isNow) MicaPalette.NowAccent else MicaPalette.NextAccent,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = 0.7.sp,
        style = MaterialTheme.typography.labelSmall,
        modifier = modifier,
    )
}
