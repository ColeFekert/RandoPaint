// Paint brushes: leave color behind them.
export const BRUSH_SHAPES = [
  'round',
  'square',
  'triangle',
  'diamond',
  'calligraphy',
  'spray',
  'star',
  'heart',
  'confetti',
  'dashed',
  'hairy',
] as const
export type BrushShape = (typeof BRUSH_SHAPES)[number]

// Effect tools: manipulate whatever's already on the canvas instead of
// depositing color.
export const EFFECT_TOOLS = ['eraser', 'blur', 'invert', 'smear', 'pixelate', 'posterize'] as const
export type EffectTool = (typeof EFFECT_TOOLS)[number]

export type ToolKind = { type: 'brush'; shape: BrushShape } | { type: 'effect'; effect: EffectTool }

export function toolKindKey(kind: ToolKind): string {
  return kind.type === 'brush' ? kind.shape : kind.effect
}

export const TOOL_ICONS: Record<string, string> = {
  round: '🟢',
  square: '◼️',
  triangle: '🔺',
  diamond: '🔷',
  calligraphy: '🖋️',
  spray: '💨',
  star: '⭐',
  heart: '💗',
  confetti: '🎊',
  dashed: '➖',
  hairy: '🧶',
  eraser: '🧽',
  blur: '🌫️',
  invert: '🌗',
  smear: '👆',
  pixelate: '🧩',
  posterize: '🎚️',
}

export const COLOR_MODES = ['solid', 'gradient', 'rainbow'] as const
export type ColorMode = (typeof COLOR_MODES)[number]

export const BLEND_MODES: GlobalCompositeOperation[] = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'soft-light',
  'hard-light',
]

/** CSS `filter` strings applied per-stroke via the canvas 2D context's `filter` property. */
export const FILTERS: string[] = [
  'none',
  'blur(1.5px)',
  'blur(3px)',
  'contrast(160%)',
  'saturate(220%)',
  'sepia(60%)',
  'grayscale(70%)',
  'hue-rotate(90deg)',
  'hue-rotate(200deg)',
  'drop-shadow(2px 2px 3px rgba(0,0,0,0.35))',
]

export interface ToolState {
  kind: ToolKind
  /** Base brush/effect radius in px, before pressure is factored in. */
  size: number
  /** 0-1 */
  opacity: number
  color: string
  /** Secondary color — used by gradient colorMode and by the confetti brush. */
  color2: string
  colorMode: ColorMode
  blendMode: GlobalCompositeOperation
  /** CSS filter string, or 'none'. Only applied for paint brushes, not effect tools. */
  filter: string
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

/** The tool properties a random button (or Surprise Mode) can reroll.
 * 'brush' and 'effect' both reroll `tool.kind`, but constrained to their own
 * class — Normal Brushes (deposit color) vs Effect Tools (manipulate
 * whatever's already painted) — so a user who only wants to keep painting
 * doesn't get an effect tool that (looking) does nothing on blank canvas. */
export type RandomizableProp = 'brush' | 'effect' | 'size' | 'opacity' | 'color' | 'style'
