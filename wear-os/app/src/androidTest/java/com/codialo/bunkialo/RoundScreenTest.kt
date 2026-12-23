package com.codialo.bunkialo

import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeUp
import com.codialo.bunkialo.presentation.MainActivity
import kotlin.math.hypot
import kotlin.math.max
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test

/** Google Play rejected 1.0.3 because the round screen edge cut off text. */
class RoundScreenTest {
    @get:Rule
    val compose = createAndroidComposeRule<MainActivity>()

    @Test
    fun scrolledTextStaysInsideTheRoundScreen() {
        assumeTrue(compose.activity.resources.configuration.isScreenRound)
        repeat(2) {
            repeat(12) {
                assertTextInsideCircle()
                compose.onRoot().performTouchInput {
                    swipeUp(startY = centerY, endY = centerY - height / 6f, durationMillis = 400)
                }
                compose.waitForIdle()
            }
            compose.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }
            compose.waitForIdle()
        }
    }

    private fun assertTextInsideCircle() {
        val root = compose.onRoot().fetchSemanticsNode().boundsInRoot
        val text = SemanticsMatcher.keyIsDefined(SemanticsProperties.Text)
        compose.onAllNodes(text, useUnmergedTree = true).fetchSemanticsNodes().forEach { node ->
            val label = node.config[SemanticsProperties.Text].joinToString()
            val bounds = node.boundsInRoot
            // Items kept ready off screen exist without being placed.
            if (node.layoutInfo.isPlaced && !bounds.isEmpty) {
                assertTrue("\"$label\" is cut off at $bounds", bounds.furthestCornerFrom(root) <= root.width / 2f)
            }
        }
    }

    private fun Rect.furthestCornerFrom(screen: Rect): Float = hypot(
        max(screen.center.x - left, right - screen.center.x),
        max(screen.center.y - top, bottom - screen.center.y),
    )
}
