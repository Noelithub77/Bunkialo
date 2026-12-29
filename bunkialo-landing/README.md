# Bunkialo landing page

A static site built with Vite and TypeScript. The root `pnpm run web:build` copies it into the web app, and the Worker serves both at <https://bunkialo.allpyq.in>.

- `/` is this page for visitors and the app for signed-in students.
- `/home` is always this page. The logo in the app links to it.

```bash
pnpm install
pnpm run dev      # http://127.0.0.1:4173
pnpm test         # platform links and bunk math
pnpm run build    # type check, then build to dist/
```

## How it loads

- `index.html` holds all the content and inlines the critical CSS, so the hero renders before any script runs. The build replaces `<!--logo:CLASS-->` with `../assets/landing/logo.svg` (see `vite.config.ts`).
- `src/main.ts` stays small. It picks the download button for the device (Google Play on Android, the web app everywhere else), loads videos only when they come near the screen, and wires up the copy buttons.
- `src/enhance.ts` loads when the browser is idle. It adds Lenis smooth scrolling, GSAP text motion, the agent prompt and the hand-drawn scenes.
- `src/scenes/*.ts` draw Excalidraw-style sketches with rough.js. Each scene returns a paused GSAP timeline, labelled `step0…` to match its step pills. Every scene has a wide layout and a narrow one (960 px and below).
- With reduced motion turned on, scenes show their final frame, videos wait for a tap, and nothing animates.
- Scenes start at the viewport edge and keep their drawing animation. Fast scrolling above 2500 pixels per second speeds the sequence up to finish in about 0.6 seconds; desktop WiFix scrubbing also accelerates without jumping to the end.

## Media

App recordings use dark mode and anonymised demo data. Each feature has four files in `../assets/landing/media/`:

- a 540 px wide AV1 `webm` (SVT-AV1, CRF 50) and an H.264 `mp4` fallback;
- `avif` and `webp` posters at 544×1176.

Stills for Wear OS and Omarchy are `avif` with a `webp` fallback. Font details are in `../assets/landing/fonts/README.md`.

## README art

`../scripts/readme-art.ts` exports the hero, download buttons and the five scenes to `assets/readme/` for the repository README. Each SVG embeds a Nunito or Excalifont subset and loops its draw-on animation, which stops under reduced motion. Subsetting runs `pyftsubset` through `uvx`, and Playwright comes from the root `node_modules`.

```bash
pnpm run build && pnpm exec vite preview --port 4180 &
node ../scripts/readme-art.ts    # or pass another page URL
```

## Deployment

Run `pnpm run worker:deploy` from the repository root. It builds this page and the app together. Built files go to `/site`, because the app owns `/assets`. Response headers and cache times are in `public/_headers`.

The old address, <https://bunkialo.noel.is-a.dev>, is a Vercel project named `bunkialo2` that only redirects here (`vercel.json`). Git pushes do not deploy it. Change it with `vercel deploy --prod` from the repository root.
