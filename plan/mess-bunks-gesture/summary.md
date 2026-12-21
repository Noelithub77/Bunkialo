# Tab gestures

- Scope: preserve the existing pager and carousel, fix gesture ownership, test Android and mobile web, push main, build and deploy through the existing release surfaces.
- Earlier fix: Android tab-view adapter patch guards moving pages and assists short swipes. Carousel ownership still starts on scroll and ends on momentum, allowing a stale lock after a cancelled scroll and blocking immediate tab swipes during momentum.
- Reproduction: on the isolated Android emulator, swipe the meal carousel, then immediately swipe left on the daily menu. The first tab swipe is ignored; a later swipe works. Standard and interrupted mobile Chromium swipes currently settle.

## Earlier carousel and web checks

- Carousel ownership now follows touch start, end, cancellation and focus cleanup. Each carousel has its own owner, and cannot disable a moving tab pager.
- The existing tab-view patch recovers web gestures when the touch target disappears or the browser delivers release, cancellation or blur outside the responder. It respects disabled tab animation.
- Regression tests reproduced both failures before the fixes in the initial investigation.
- `bun run test`: 126 passing tests in 30 files. `bun run typecheck`: passed. Frozen dependency installation: passed.
- Production web build: passed. Mobile Chromium (real CDP touch input) and WebKit (synthetic DOM touches): seven scenarios each passed. Artifacts: `artifacts/playwright/tab-gestures/`.
- Android debug build: successful. Fresh Metro app replay: all 40 steps passed; final screen visually checked as fully settled Attendance. Replay: `tests/e2e/android/tab-gestures.ad`; result: `artifacts/android-tab-gestures/replay-result.txt`.

## Mess to Dashboard

- Android reports a zero offset for the selected tab at idle. That event alone cannot verify visual alignment. Allow the selection to arrive, then align the pager without animation. Keep the existing short swipe threshold and cancel pending corrections on a new drag or tab change.
- The regression tests exercise the adapter installed by pnpm, including a partial swipe, a late Dashboard selection and a tap on Bunks during correction. The same tests passed with the 1.5.1 dependency set. These checks do not verify the physical display.
- Keep the patch and its lockfile checksum together. A frozen install applies the patch without changing dependency versions.

## Touch feedback

**[chosen]** Match strength to the action across the app. Use one strong pulse on tab changes and deliberate actions, a medium tick for selections and distinct success and error patterns for outcomes. Keep initial positioning and automatic carousel resets quiet. Confirm strength and swipe alignment on Android before considering device behaviour verified.

For attendance and inbox swipes, cue the first crossing in each direction. Only act on a completed release beyond the threshold. Leave immediate attendance confirmations to their existing success feedback. For clipboard actions, give feedback after the write resolves and keep empty log exports silent.
