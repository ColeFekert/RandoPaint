export const BRUSH_TYPES = ['round', 'square', 'calligraphy', 'spray', 'star'] as const
export type BrushType = (typeof BRUSH_TYPES)[number]

export const BRUSH_ICONS: Record<BrushType, string> = {
  round: '🟢',
  square: '◼️',
  calligraphy: '🖋️',
  spray: '💨',
  star: '⭐',
}

export interface ToolState {
  brush: BrushType
  /** Base brush size in px, before pressure is factored in. */
  size: number
  /** 0-1 */
  opacity: number
  /** Any valid CSS color string. */
  color: string
}

export interface StrokePoint {
  x: number
  y: number
  /** 0-1, defaults to 1 for mouse input. */
  pressure: number
}

export interface Stroke {
  id: string
  tool: ToolState
  points: StrokePoint[]
}

/** The tool properties a random button (or Surprise Mode) can reroll. */
export type RandomizableProp = 'brush' | 'size' | 'opacity' | 'color'
