package com.codialo.bunkialo.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.compositeOver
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
    val surfaceBrush: Brush,
    val nowSurfaceBrush: Brush,
    val nextSurfaceBrush: Brush,
    val borderBrush: Brush,
    val labChipFill: Color,
)

enum class CardHighlight {
    NOW,
    NEXT,
    NONE,
}

object MicaPalette {
    // Pure AMOLED black canvas with accent-infused dark frosted Mica gradients.
    val CanvasBackground = Color.Black
    val TextPrimary = Color(0xFFF3F3F3)
    val TextSecondary = Color(0xFF9E9E9E)
    val TextTime = Color(0xFFD0D0D0)
    val TextMuted = Color(0xFF757575)
    val Hairline = Color(0x18FFFFFF)

    val MatteSurface = Color(0xFF161616)
    val MatteBorder = Color(0x20FFFFFF)

    val NowAccent = Color(0xFF7CD4AB)
    val NextAccent = Color(0xFFBBA2F5)

    val CardShape = RoundedCornerShape(18.dp)
    val LabChipShape = RoundedCornerShape(6.dp)
    val PillShape = RoundedCornerShape(50)

    val TopScrimBrush: Brush = Brush.verticalGradient(
        colorStops = arrayOf(
            0.0f to Color(0xF2000000),
            0.65f to Color(0x88000000),
            1.0f to Color.Transparent,
        ),
    )

    val NowBorderBrush: Brush = Brush.verticalGradient(
        colorStops = arrayOf(
            0.0f to Color(0xD67CD4AB),
            0.55f to Color(0x707CD4AB),
            1.0f to Color(0x337CD4AB),
        ),
    )

    val NextBorderBrush: Brush = Brush.verticalGradient(
        colorStops = arrayOf(
            0.0f to Color(0xCCB49AEF),
            0.55f to Color(0x66B49AEF),
            1.0f to Color(0x2E8B5CF6),
        ),
    )

    private val darkCardTopBase = Color(0xFF161616)
    private val darkCardMidBase = Color(0xFF111111)
    private val darkCardBottom = Color(0xFF0B0B0B)

    private fun tone(
        accent: Color,
        topTintAlpha: Float = 0.16f,
        midTintAlpha: Float = 0.055f,
    ): MicaTone {
        val topColor = accent.copy(alpha = topTintAlpha).compositeOver(darkCardTopBase)
        val midColor = accent.copy(alpha = midTintAlpha).compositeOver(darkCardMidBase)
        val liftedTop = accent.copy(alpha = (topTintAlpha + 0.05f).coerceAtMost(0.24f))
            .compositeOver(Color(0xFF1A1A1A))
        val nowTop = NowAccent.copy(alpha = 0.18f).compositeOver(topColor)

        return MicaTone(
            accent = accent,
            surfaceBrush = Brush.verticalGradient(
                colorStops = arrayOf(
                    0.0f to topColor,
                    0.46f to midColor,
                    1.0f to darkCardBottom,
                ),
            ),
            nowSurfaceBrush = Brush.verticalGradient(
                colorStops = arrayOf(
                    0.0f to nowTop,
                    0.48f to midColor,
                    1.0f to darkCardBottom,
                ),
            ),
            nextSurfaceBrush = Brush.verticalGradient(
                colorStops = arrayOf(
                    0.0f to liftedTop,
                    0.48f to midColor,
                    1.0f to darkCardBottom,
                ),
            ),
            borderBrush = Brush.verticalGradient(
                colorStops = arrayOf(
                    0.0f to accent.copy(alpha = 0.28f),
                    0.45f to Color(0x18FFFFFF),
                    1.0f to Color(0x0AFFFFFF),
                ),
            ),
            labChipFill = accent.copy(alpha = 0.14f),
        )
    }

    // Per-course frosted Mica gradients melting into deep carbon black (keeping BLUE subtle so cards never look navy).
    private val roseTone = tone(Color(0xFFE8A2B2))
    private val lavenderTone = tone(Color(0xFFC2B1EB))
    private val mintTone = tone(Color(0xFF82D1AE))
    private val blueTone = tone(Color(0xFF9AC5DC), topTintAlpha = 0.09f, midTintAlpha = 0.025f)
    private val peachTone = tone(Color(0xFFE7B48E))
    private val yellowTone = tone(Color(0xFFE0CC7E))
    private val lilacTone = tone(Color(0xFFCAACE8))
    private val aquaTone = tone(Color(0xFF7ECDC5), topTintAlpha = 0.13f, midTintAlpha = 0.04f)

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

@Composable
fun TransformingLazyColumnItemScope.MicaCardContainer(
    tone: MicaTone,
    highlight: CardHighlight,
    transformationSpec: TransformationSpec,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable BoxScope.() -> Unit,
) {
    val surfaceBrush = when (highlight) {
        CardHighlight.NOW -> tone.nowSurfaceBrush
        CardHighlight.NEXT -> tone.nextSurfaceBrush
        CardHighlight.NONE -> tone.surfaceBrush
    }
    val borderBrush = when (highlight) {
        CardHighlight.NOW -> MicaPalette.NowBorderBrush
        CardHighlight.NEXT -> MicaPalette.NextBorderBrush
        CardHighlight.NONE -> tone.borderBrush
    }
    val borderWidth = when (highlight) {
        CardHighlight.NOW -> 1.25.dp
        CardHighlight.NEXT -> 1.dp
        CardHighlight.NONE -> 0.8.dp
    }

    val interactiveModifier = if (onClick != null) {
        Modifier.clickable(onClick = onClick)
    } else {
        Modifier
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .graphicsLayer {
                with(transformationSpec) {
                    applyContainerTransformation(scrollProgress)
                }
                // Avoid per-card offscreen FBO allocation for full-opacity frosted Mica cards.
                compositingStrategy = if (alpha >= 0.99f) {
                    CompositingStrategy.Auto
                } else {
                    CompositingStrategy.ModulateAlpha
                }
            }
            .clip(MicaPalette.CardShape)
            .background(surfaceBrush)
            .border(width = borderWidth, brush = borderBrush, shape = MicaPalette.CardShape)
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
    val label = if (isNow) "NOW" else "NEXT"
    val accent = if (isNow) MicaPalette.NowAccent else MicaPalette.NextAccent

    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        if (isNow) {
            Box(
                modifier = Modifier
                    .size(5.dp)
                    .background(accent, CircleShape),
            )
        }
        Text(
            text = label,
            color = accent,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 0.7.sp,
            style = MaterialTheme.typography.labelSmall,
        )
    }
}
