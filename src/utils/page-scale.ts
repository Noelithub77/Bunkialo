const PHONE_SCALE = 0.875;

/** How large browsers draw the page. Text and spacing at full size look too big on a phone. */
export const pageScale = Math.min(window.screen.width, window.screen.height) < 600 ? PHONE_SCALE : 1;

/** Uses the viewport instead of CSS zoom, so touches and safe areas stay in layout units. */
export function applyPageScale() {
  if (pageScale === 1) return;
  // An iPhone zooms into inputs drawn below 16px and stays there. The maximum stops that, and pinching still works.
  const limit = /iPhone/.test(navigator.userAgent) ? `, maximum-scale=${pageScale}` : "";
  document.querySelector('meta[name="viewport"]')?.setAttribute(
    "content", `width=device-width, initial-scale=${pageScale}${limit}, viewport-fit=cover`,
  );
}
