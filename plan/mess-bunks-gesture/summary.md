# Tab gestures

- Scope: preserve the existing pager and carousel, fix gesture ownership, test Android and mobile web, push main, build and deploy through the existing release surfaces.
- Earlier fix: Android tab-view adapter patch guards moving pages and assists short swipes. Carousel ownership still starts on scroll and ends on momentum, allowing a stale lock after a cancelled scroll and blocking immediate tab swipes during momentum.
- Reproduction: on the isolated Android emulator, swipe the meal carousel, then immediately swipe left on the daily menu. The first tab swipe is ignored; a later swipe works. Standard and interrupted mobile Chromium swipes currently settle.

## Earlier carousel and web checks

- Carousel ownership now follows touch start, end, cancellation and focus cleanup. Each carousel has its own owner, and cannot disable a moving tab pager.
- The existing tab-view patch recovers web gestures when the touch target disappears or the browser delivers release, cancellation or blur outside the responder. It respects disabled tab animation.
- Regression tests reproduced both failures before the fixes in the initial investigation.
- `pnpm test`: 126 passing tests in 30 files. `pnpm run typecheck`: passed. Frozen dependency installation: passed.
- Production web build: passed. Mobile Chromium (real CDP touch input) and WebKit (synthetic DOM touches): seven scenarios each passed. Artifacts: `artifacts/playwright/tab-gestures/`.
- Android debug build: successful. Fresh Metro app replay: all 40 steps passed; final screen visually checked as fully settled Attendance. Replay: `tests/e2e/android/tab-gestures.ad`; result: `artifacts/android-tab-gestures/replay-result.txt`.

## Android pager settle

- Compose reports `idle` on release, before its snap animation runs. The real landing arrives about half a second later as a page selection. Any correction keyed to that early idle cancels the snap: the earlier short-swipe assist and 50 ms realign jumped quick flicks back to the previous tab.
- **[chosen]** Trust the native pager. No assist, no idle-time realign, no timers. Hold `swipeEnabled` until idle, because disabling a Compose pager mid-drag cancels its snap. Page wrappers follow motion through a small store so swipes do not re-render the scenes, and the `onPageScroll` event is memoized with no JS listener.
- Pull-to-refresh only reacts to a tab swipe on the screen that received the touch.
- Release build on the phone emulator, 48 scripted gestures (flicks, slow, partial, diagonal, carousel then tab, taps): shipped adapter 42 correct with all six partial drags switching tabs; new adapter 48 correct, no stuck pages, including taps during a settle. Screen renders during 16 flicks fell from 141 to 56. Settle time is unchanged at about 550 ms. Frame timing on the emulator is dominated by software rendering and was not a useful signal.
- A flick reversed within about 60 ms lands one tab past the start; that is Compose's snap rule.
- Keep the patch and its lockfile checksum together. Regenerate it with `pnpm patch` and `pnpm patch-commit`.

## Touch feedback

**[chosen]** Match strength to the action across the app. Use one strong pulse on tab changes and deliberate actions, a medium tick for selections and distinct success and error patterns for outcomes. Keep initial positioning and automatic carousel resets quiet. Confirm strength and swipe alignment on Android before considering device behaviour verified.

For attendance and inbox swipes, cue the first crossing in each direction. Only act on a completed release beyond the threshold. Leave immediate attendance confirmations to their existing success feedback. For clipboard actions, give feedback after the write resolves and keep empty log exports silent.
