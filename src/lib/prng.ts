// A seeded, deterministic PRNG — used anywhere a brush needs "randomness"
// that must still reproduce pixel-identically on redraw (resize, reload
// from localStorage, replaying the stroke log). Math.random() would give a
// different result every time a stroke is replayed; mulberry32 seeded from
// the stroke's own id + segment index always gives the same sequence for
// the same stroke, so spray/star/confetti/hairy brushes stay static once
// painted instead of reshuffling on every unrelated canvas update.

export function hashString(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Returns a `() => number` generator producing floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return function random() {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}
