export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export function randFloat(min: number, max: number): number {
  return Math.random() * (max - min) + min
}

export function pick<T>(items: readonly T[]): T {
  return items[randInt(0, items.length - 1)]
}

/** A vibrant, paint-like color — avoids the muddy/near-black or near-white
 * ends of the HSL space so random picks stay fun to paint with. */
export function randomColor(): string {
  const hue = randInt(0, 359)
  const saturation = randInt(65, 100)
  const lightness = randInt(35, 65)
  return `hsl(${hue} ${saturation}% ${lightness}%)`
}
