import { create } from 'zustand'
import { BLEND_MODES, COLOR_MODES, FILTERS } from '../types'
import type { RandomizableProp, Stroke, ToolState } from '../types'
import { pick, randFloat, randInt, randomBrushKind, randomColor, randomEffectKind, randomToolKind } from '../lib/random'

export type ChaosEffect = 'invert' | 'flash' | 'confetti' | 'shake'
const CHAOS_EFFECTS: ChaosEffect[] = ['invert', 'flash', 'confetti', 'shake']

// RandoPaint never persists your painting — reload and it's gone (export as
// PNG if you want to keep it). Earlier versions did auto-save to
// localStorage; this cleans up any leftover data from that so it doesn't
// just sit there orphaned forever.
try {
  localStorage.removeItem('randopaint:strokes:v1')
  localStorage.removeItem('randopaint:strokes:v2')
} catch {
  // Storage unavailable (e.g. private browsing) — nothing to clean up.
}

const MIN_SIZE = 4
const MAX_SIZE = 70
const MIN_OPACITY = 0.25
const MAX_OPACITY = 1

function randomSize(): number {
  return randInt(MIN_SIZE, MAX_SIZE)
}

function randomOpacity(): number {
  return Math.round(randFloat(MIN_OPACITY, MAX_OPACITY) * 100) / 100
}

function randomTool(): ToolState {
  return {
    kind: randomToolKind(),
    size: randomSize(),
    opacity: randomOpacity(),
    color: randomColor(),
    color2: randomColor(),
    colorMode: pick(COLOR_MODES),
    blendMode: pick(BLEND_MODES),
    filter: pick(FILTERS),
  }
}

interface AppState {
  tool: ToolState
  strokes: Stroke[]
  soundEnabled: boolean

  surpriseActive: boolean
  surpriseProps: Record<RandomizableProp, boolean>
  /** Whether Surprise Mode is also allowed to fire chaos events on its own. */
  surpriseChaos: boolean

  /** Bumped each time a chaos effect should play; Canvas reacts to the nonce. */
  chaosEvent: { effect: ChaosEffect; nonce: number } | null

  randomize: (props: RandomizableProp[]) => void
  randomizeAll: () => void
  addStroke: (stroke: Stroke) => void
  addStrokes: (strokes: Stroke[]) => void
  clearCanvas: () => void
  toggleSound: () => void
  setSurpriseActive: (active: boolean) => void
  setSurpriseProp: (prop: RandomizableProp, enabled: boolean) => void
  setSurpriseChaos: (enabled: boolean) => void
  triggerChaos: (effect?: ChaosEffect) => void
}

export const useAppStore = create<AppState>((set) => ({
  tool: randomTool(),
  strokes: [],
  soundEnabled: true,

  surpriseActive: false,
  surpriseProps: { brush: true, effect: true, size: true, opacity: true, color: true, style: true },
  surpriseChaos: false,

  chaosEvent: null,

  randomize: (props) =>
    set((state) => {
      const next: ToolState = { ...state.tool }
      for (const prop of props) {
        if (prop === 'brush') next.kind = randomBrushKind()
        if (prop === 'effect') next.kind = randomEffectKind()
        if (prop === 'size') next.size = randomSize()
        if (prop === 'opacity') next.opacity = randomOpacity()
        if (prop === 'color') {
          next.color = randomColor()
          next.color2 = randomColor()
        }
        if (prop === 'style') {
          next.colorMode = pick(COLOR_MODES)
          next.blendMode = pick(BLEND_MODES)
          next.filter = pick(FILTERS)
        }
      }
      return { tool: next }
    }),

  randomizeAll: () => set({ tool: randomTool() }),

  addStroke: (stroke) => set((state) => ({ strokes: [...state.strokes, stroke] })),

  addStrokes: (newStrokes) => set((state) => ({ strokes: [...state.strokes, ...newStrokes] })),

  clearCanvas: () => set({ strokes: [] }),

  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),

  setSurpriseActive: (active) => set({ surpriseActive: active }),
  setSurpriseProp: (prop, enabled) =>
    set((state) => ({ surpriseProps: { ...state.surpriseProps, [prop]: enabled } })),
  setSurpriseChaos: (enabled) => set({ surpriseChaos: enabled }),

  triggerChaos: (effect) =>
    set({ chaosEvent: { effect: effect ?? pick(CHAOS_EFFECTS), nonce: Date.now() + Math.random() } }),
}))
