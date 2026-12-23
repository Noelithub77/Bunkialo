package com.codialo.bunkialo.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.GraphicsLayerScope
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalScrollCaptureInProgress
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import kotlin.math.sqrt

private val EdgeMargin = 2.dp

/** Kept clear at the top so scrolled items never run under the clock. */
private val ClockHeight = 24.dp

private const val FULLY_VISIBLE_SCALE = 0.8f
private const val HIDDEN_SCALE = 0.6f

/**
 * Largest scale, up to 1, that keeps a box inside a circle of [radius] when it shrinks towards its
 * inner edge. [innerEdge] is that edge's distance from the centre line, negative once the box
 * crosses it. [outerLimit] is the furthest the outer edge may reach.
 */
internal fun scaleToFitCircle(
    innerEdge: Float,
    height: Float,
    halfWidth: Float,
    radius: Float,
    outerLimit: Float = radius,
): Float {
    if (height <= 0f || innerEdge >= outerLimit) return 0f
    // Outer corner on the circle: (innerEdge + height * k)^2 + (halfWidth * k)^2 = radius^2.
    val a = height * height + halfWidth * halfWidth
    val b = innerEdge * height
    val discriminant = b * b - a * (innerEdge * innerEdge - radius * radius)
    if (discriminant <= 0f) return 0f
    val circleScale = (-b + sqrt(discriminant)) / a
    return minOf(1f, circleScale, (outerLimit - innerEdge) / height).coerceAtLeast(0f)
}

/** Shrinks content near the edge of a round screen until it fits, and fades it before it is cut off. */
@Immutable
class RoundFit(
    private val diameter: Float,
    private val margin: Float,
    private val clockHeight: Float,
    private val enabled: Boolean,
) {
    /** [offsetInItem] places content that sits inside a taller list item. */
    fun modifier(
        itemScope: TransformingLazyColumnItemScope,
        offsetInItem: () -> Float = { 0f },
    ): Modifier = if (!enabled) {
        Modifier
    } else {
        Modifier.graphicsLayer {
            val progress = with(itemScope) { scrollProgress }
            if (progress.isSpecified) fit(progress.topOffsetFraction * diameter + offsetInItem())
        }
    }

    private fun GraphicsLayerScope.fit(top: Float) {
        val center = diameter / 2f
        val radius = center - margin
        val isLowerHalf = top + size.height / 2f >= center
        val scale = scaleToFitCircle(
            innerEdge = if (isLowerHalf) top - center else center - top - size.height,
            height = size.height,
            halfWidth = size.width / 2f,
            radius = radius,
            outerLimit = if (isLowerHalf) radius else center - clockHeight,
        )
        transformOrigin = TransformOrigin(0.5f, if (isLowerHalf) 0f else 1f)
        scaleX = scale
        scaleY = scale
        alpha = ((scale - HIDDEN_SCALE) / (FULLY_VISIBLE_SCALE - HIDDEN_SCALE)).coerceIn(0f, 1f)
        compositingStrategy = if (alpha < 1f) CompositingStrategy.ModulateAlpha else CompositingStrategy.Auto
    }
}

@Composable
fun rememberRoundFit(): RoundFit {
    val diameter = LocalWindowInfo.current.containerSize.height.toFloat()
    val density = LocalDensity.current
    // Long screenshots lay the list out taller than the screen, so nothing should shrink there.
    val enabled = LocalConfiguration.current.isScreenRound && !LocalScrollCaptureInProgress.current
    return remember(diameter, density, enabled) {
        with(density) { RoundFit(diameter, EdgeMargin.toPx(), ClockHeight.toPx(), enabled) }
    }
}
