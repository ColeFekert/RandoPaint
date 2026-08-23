# RandoPaint

A paint app like MS Paint or KidPix, except you never get to choose your
tool, size, opacity, color, or style — you can only roll the dice.

## Stack

- **React + TypeScript + Vite** — static site, no backend.
- **HTML5 Canvas 2D API** for drawing, driven by the **Pointer Events API**
  so mouse, touch, and stylus (with pressure) all go through one code path.
- **Zustand** for tool/app state.
- **Tailwind CSS v4** for the UI.
- **Web Audio API** for synthesized (not file-based) sound effects.

## Features

- Random buttons for tool, size, opacity, color, and style, plus a
  "randomize everything" dice.
- **11 brush shapes**: round, square, triangle, diamond, calligraphy, spray,
  star, heart, confetti, dashed, hairy — see [src/lib/brushes.ts](src/lib/brushes.ts).
- **6 effect tools** that manipulate existing pixels instead of depositing
  color: eraser, blur, invert, smear, pixelate, posterize.
- **Style randomization**: gradient/rainbow color modes (cycling along the
  stroke path), 14 blend modes, and a pool of CSS filters (blur, contrast,
  saturate, hue-rotate, drop-shadow, etc).
- An explicit **Chaos** button (🌪️) for one-off surprise effects (invert,
  flash, confetti burst, shake) — always manually triggered, never automatic
  on its own.
- **Surprise Mode** (🔀): opt in to which properties (and optionally chaos
  events) get auto-rerolled at random intervals while it's active.
- No persistence — reload and the canvas is blank. Export as a PNG (💾) if
  you want to keep a painting; that's the only "save."

## Architecture notes

Every stroke is stored as a serializable event
(`{ tool, points[] }` — see [src/types.ts](src/types.ts)) rather than just
painted pixels, kept in memory only for the current session (nothing is
persisted — see "No persistence" above). That in-memory log is what makes
export/replay-on-resize possible, and it's also the natural shape to
broadcast over a websocket later if a shared live canvas gets built.

Canvas resizing (and any other full-canvas rebuild) replays that log in
small time-boxed batches per animation frame rather than all at once, so
the page stays responsive even mid-replay for a long painting session —
see `redrawAllChunked` in [src/components/Canvas.tsx](src/components/Canvas.tsx).

Stamp-style brushes (spray, star, confetti, heart, hairy) use a **seeded
PRNG** ([src/lib/prng.ts](src/lib/prng.ts)) keyed off each stroke's id, not
`Math.random()` — so a stroke's "random" texture reproduces pixel-identically
every time it's replayed (resize, reload, an unrelated new stroke), instead
of reshuffling on every redraw. Live drawing and replay both funnel through
the same [renderSegment](src/lib/renderStroke.ts) function for exactly this
reason: they must never be able to diverge.

Chaos effects that bake pixels (confetti) are logged as real strokes via
`addStrokes`, so they survive redraws too. Effects that are purely visual
(invert/flash/shake) intentionally stay transient.

Sound is deterministic per tool state (see
[src/lib/sound.ts](src/lib/sound.ts)): the same rolled tool always makes the
same blip, so sound only changes when a random button (or Surprise Mode)
actually rerolls something — not on every stroke.

## Getting started

```bash
npm install
npm run dev
```

## Embedding as a self-contained HTML file

```bash
npm run build:standalone
```

Produces a single `dist-standalone/index.html` with all JS/CSS inlined (no
external requests at all — the app uses no fonts, images, or network calls
to begin with). Upload that one file anywhere and `<iframe src="...">` it,
or embed it directly via `srcdoc`.

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — typecheck and build for production (multi-file, for normal hosting)
- `npm run build:standalone` — typecheck and build a single self-contained HTML file
- `npm run preview` — preview the production build locally
- `npm run lint` — run oxlint
