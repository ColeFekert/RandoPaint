import type { StrokePoint, ToolState } from '../types'
import { randFloat, randInt } from './random'

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function distance(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** Blends the tool's base size with live pressure, so a stylus still has
 * some expressive range on top of whatever size got randomly rolled. */
function widthFor(tool: ToolState, pressure: number): number {
  const factor = 0.35 + 0.65 * pressure
  return Math.max(1, tool.size * factor)
}

function drawLineSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
  cap: CanvasLineCap,
): void {
  ctx.save()
  ctx.globalAlpha = tool.opacity
  ctx.strokeStyle = tool.color
  ctx.lineCap = cap
  ctx.lineJoin = cap === 'square' ? 'miter' : 'round'
  ctx.lineWidth = widthFor(tool, (from.pressure + to.pressure) / 2)
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
  ctx.restore()
}

/** Fixed-angle "nib" brush: draws a quad between the two points, like a flat
 * calligraphy pen held at a constant angle regardless of stroke direction. */
function drawCalligraphySegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
): void {
  const angle = Math.PI / 4
  const width = widthFor(tool, (from.pressure + to.pressure) / 2)
  const dx = Math.cos(angle) * (width / 2)
  const dy = Math.sin(angle) * (Math.max(1, width * 0.35) / 2)

  ctx.save()
  ctx.globalAlpha = tool.opacity
  ctx.fillStyle = tool.color
  ctx.beginPath()
  ctx.moveTo(from.x - dx, from.y - dy)
  ctx.lineTo(from.x + dx, from.y + dy)
  ctx.lineTo(to.x + dx, to.y + dy)
  ctx.lineTo(to.x - dx, to.y - dy)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Walks from `from` to `to` in fixed-distance steps, calling `place` at
 * each — used by the stamp-style brushes (spray, star) so fast strokes
 * still get continuous coverage instead of gaps between pointer events. */
function eachStampAlong(
  from: StrokePoint,
  to: StrokePoint,
  spacing: number,
  place: (x: number, y: number, pressure: number) => void,
): void {
  const dist = distance(from, to)
  const steps = Math.max(1, Math.ceil(dist / spacing))
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    place(lerp(from.x, to.x, t), lerp(from.y, to.y, t), lerp(from.pressure, to.pressure, t))
  }
}

function drawSpraySegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
): void {
  ctx.save()
  ctx.fillStyle = tool.color
  eachStampAlong(from, to, Math.max(4, tool.size * 0.25), (x, y, pressure) => {
    const radius = widthFor(tool, pressure)
    const dots = randInt(3, 8)
    for (let i = 0; i < dots; i++) {
      const angle = randFloat(0, Math.PI * 2)
      const r = randFloat(0, radius)
      ctx.globalAlpha = tool.opacity * randFloat(0.4, 1)
      ctx.beginPath()
      ctx.arc(x + Math.cos(angle) * r, y + Math.sin(angle) * r, randFloat(0.5, 1.5), 0, Math.PI * 2)
      ctx.fill()
    }
  })
  ctx.restore()
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, rotation: number): void {
  const spikes = 5
  const step = Math.PI / spikes
  ctx.beginPath()
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45
    const a = rotation + i * step
    const px = x + Math.cos(a) * r
    const py = y + Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
}

function drawStarSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
): void {
  ctx.save()
  ctx.fillStyle = tool.color
  ctx.globalAlpha = tool.opacity
  eachStampAlong(from, to, Math.max(6, tool.size * 0.9), (x, y, pressure) => {
    drawStar(ctx, x, y, widthFor(tool, pressure) / 1.6, randFloat(0, Math.PI * 2))
  })
  ctx.restore()
}

/** Draws one segment of a stroke using whichever brush is active. Calling
 * this with `from === to` (or an identical point) renders a single dab —
 * used for clicks/taps with no movement. */
export function drawStrokeSegment(
  ctx: CanvasRenderingContext2D,
  tool: ToolState,
  from: StrokePoint,
  to: StrokePoint,
): void {
  switch (tool.brush) {
    case 'round':
      drawLineSegment(ctx, from, to, tool, 'round')
      break
    case 'square':
      drawLineSegment(ctx, from, to, tool, 'square')
      break
    case 'calligraphy':
      drawCalligraphySegment(ctx, from, to, tool)
      break
    case 'spray':
      drawSpraySegment(ctx, from, to, tool)
      break
    case 'star':
      drawStarSegment(ctx, from, to, tool)
      break
  }
}
