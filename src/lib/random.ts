import { BRUSH_SHAPES, EFFECT_TOOLS } from '../types'
import type { ToolKind } from '../types'

export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export function randFloat(min: number, max: number): number {
  return Math.random() * (max - min) + min
}

export function pick<T>(items: readonly T[]): T {
  return items[randInt(0, items.length - 1)]
}

export function pickWeighted<T>(items: { value: T; weight: number }[]): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0)
  let r = Math.random() * total
  for (const item of items) {
    if (r < item.weight) return item.value
    r -= item.weight
  }
  return items[items.length - 1].value
}

/** A vibrant, paint-like color — avoids the muddy/near-black or near-white
 * ends of the HSL space so random picks stay fun to paint with. */
export function randomColor(): string {
  const hue = randInt(0, 359)
  const saturation = randInt(65, 100)
  const lightness = randInt(35, 65)
  return `hsl(${hue} ${saturation}% ${lightness}%)`
}

/** Picks a brush shape most of the time, an effect tool sometimes — brushes
 * outnumber effects, so this also weights toward "still mostly painting".
 * Used by "randomize everything"; the two explicit random buttons use
 * randomBrushKind()/randomEffectKind() to stay within one class. */
export function randomToolKind(): ToolKind {
  return pickWeighted<ToolKind>([
    { value: randomBrushKind(), weight: 7 },
    { value: randomEffectKind(), weight: 3 },
  ])
}

export function randomBrushKind(): ToolKind {
  return { type: 'brush', shape: pick(BRUSH_SHAPES) }
}

export function randomEffectKind(): ToolKind {
  return { type: 'effect', effect: pick(EFFECT_TOOLS) }
}
