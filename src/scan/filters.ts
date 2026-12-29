/** In the order the student sees them. The number is what the shader calls the filter. */
export const SCAN_FILTERS = [
  { id: 0, label: "Original" },
  { id: 1, label: "Black pen" },
  { id: 2, label: "Blue pen" },
  { id: 3, label: "Crumpled" },
  { id: 4, label: "Yellowed" },
] as const;

export type ScanFilterId = (typeof SCAN_FILTERS)[number]["id"];
export const FIRST_FILTER: ScanFilterId = 1;

/**
 * `page` is the photo and `paper` the same page with its ink filled in. Dividing one by the other
 * leaves white paper, whatever the light, creases or age of the sheet.
 */
export const FILTER_SHADER = `
uniform shader page;
uniform shader paper;
uniform float before;
uniform float after;
uniform float progress;

half3 look(float id, half3 raw, half3 clean) {
  if (id < 0.5) return raw;
  half light = dot(clean, half3(0.299, 0.587, 0.114));
  half ink = 1.0 - smoothstep(0.42, 0.8, light);
  if (id < 1.5) return half3(1.0 - ink);
  if (id < 2.5) {
    half blue = smoothstep(0.03, 0.14, clean.b - clean.r);
    return mix(half3(1.0), mix(half3(0.05), half3(0.06, 0.2, 0.74), blue), ink);
  }
  // Creases are pale shadows, so everything lighter than real ink goes white.
  if (id < 3.5) return mix(half3(1.0), clean * 0.72, 1.0 - smoothstep(0.38, 0.7, light));
  half3 tone = clamp((clean - 0.12) / 0.8, 0.0, 1.0);
  return tone * tone * (3.0 - 2.0 * tone);
}

half4 main(float2 at) {
  half3 raw = page.eval(at).rgb;
  half3 clean = clamp(raw / max(paper.eval(at).rgb, half3(0.08)), 0.0, 1.0);
  return half4(mix(look(before, raw, clean), look(after, raw, clean), half(progress)), 1.0);
}`;
