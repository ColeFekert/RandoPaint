import { create } from 'zustand'
import type { RandomizableProp, Stroke, ToolState } from '../types'
import { BRUSH_TYPES } from '../types'
import { pick, randFloat, randInt, randomColor } from '../lib/random'
import { clearSavedStrokes, loadStrokes, saveStrokes } from '../lib/storage'

export type ChaosEffect = 'invert' | 'flash' | 'confetti' | 'shake'
const CHAOS_EFFECTS: ChaosEffect[] = ['invert', 'flash', 'confetti', 'shake']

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
    brush: pick(BRUSH_TYPES),
    size: randomSize(),
    opacity: randomOpacity(),
    color: randomColor(),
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
  clearCanvas: () => void
  toggleSound: () => void
  setSurpriseActive: (active: boolean) => void
  setSurpriseProp: (prop: RandomizableProp, enabled: boolean) => void
  setSurpriseChaos: (enabled: boolean) => void
  triggerChaos: (effect?: ChaosEffect) => void
}

export const useAppStore = create<AppState>((set) => ({
  tool: randomTool(),
  strokes: loadStrokes(),
  soundEnabled: true,

  surpriseActive: false,
  surpriseProps: { brush: true, size: true, opacity: true, color: true },
  surpriseChaos: false,

  chaosEvent: null,

  randomize: (props) =>
    set((state) => {
      const next: ToolState = { ...state.tool }
      for (const prop of props) {
        if (prop === 'brush') next.brush = pick(BRUSH_TYPES)
        if (prop === 'size') next.size = randomSize()
        if (prop === 'opacity') next.opacity = randomOpacity()
        if (prop === 'color') next.color = randomColor()
      }
      return { tool: next }
    }),

  randomizeAll: () => set({ tool: randomTool() }),

  addStroke: (stroke) =>
    set((state) => {
      const strokes = [...state.strokes, stroke]
      saveStrokes(strokes)
      return { strokes }
    }),

  clearCanvas: () => {
    clearSavedStrokes()
    set({ strokes: [] })
  },

  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),

  setSurpriseActive: (active) => set({ surpriseActive: active }),
  setSurpriseProp: (prop, enabled) =>
    set((state) => ({ surpriseProps: { ...state.surpriseProps, [prop]: enabled } })),
  setSurpriseChaos: (enabled) => set({ surpriseChaos: enabled }),

  triggerChaos: (effect) =>
    set({ chaosEvent: { effect: effect ?? pick(CHAOS_EFFECTS), nonce: Date.now() + Math.random() } }),
}))
