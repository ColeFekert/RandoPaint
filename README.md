# RandoPaint

A paint app like MS Paint or KidPix, except you never get to choose your
brush, size, opacity, or color — you can only roll the dice.

## Stack

- **React + TypeScript + Vite** — static site, no backend.
- **HTML5 Canvas 2D API** for drawing, driven by the **Pointer Events API**
  so mouse, touch, and stylus (with pressure) all go through one code path.
- **Zustand** for tool/app state.
- **Tailwind CSS v4** for the UI.
- **Web Audio API** for synthesized (not file-based) sound effects.

## Features

- Random buttons for brush shape, size, opacity, and color, plus a
  "randomize everything" dice.
- Five brush engines: round, square, calligraphy (fixed-angle nib), spray,
  and star stamp — see [src/lib/brushes.ts](src/lib/brushes.ts).
- An explicit **Chaos** button (🌪️) for one-off surprise effects (invert,
  flash, confetti burst, shake) — always manually triggered, never automatic
  on its own.
- **Surprise Mode** (🔀): opt in to which properties (and optionally chaos
  events) get auto-rerolled at random intervals while it's active.
- Auto-saves your strokes to `localStorage` and restores them on reload;
  export the canvas as a PNG at any time.

## Architecture note

Every stroke is stored as a serializable event
(`{ tool, points[] }` — see [src/types.ts](src/types.ts)) rather than just
painted pixels. That's what makes local persistence/export/replay possible
now, and it's also the natural shape to broadcast over a websocket later if
a shared live canvas gets built.

## Getting started

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — typecheck and build for production
- `npm run preview` — preview the production build locally
- `npm run lint` — run oxlint
