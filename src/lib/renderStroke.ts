import { mixColors, extractHue } from './color'
import { drawStrokeSegment } from './brushes'
import { hashString } from './prng'
import type { Stroke, StrokePoint, ToolState } from '../types'

const GRADIENT_CYCLE_PX = 160

function distance(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** Resolves the color to paint with at a given distance along the stroke.
 * Uses *traveled distance*, not a 0-1 ratio of total stroke length, so it
 * works identically whether called live (total length isn't known yet) or
 * during a full replay — and long strokes get a repeating gradient/rainbow
 * cycle instead of one wash stretched thin. */
function resolveColor(tool: ToolState, traveled: number): string {
  if (tool.colorMode === 'solid') return tool.color

  const cyclePos = (traveled % GRADIENT_CYCLE_PX) / GRADIENT_CYCLE_PX

  if (tool.colorMode === 'gradient') {
    const triangle = cyclePos < 0.5 ? cyclePos * 2 : 2 - cyclePos * 2
    return mixColors(tool.color, tool.color2, triangle)
  }

  // rainbow
  const baseHue = extractHue(tool.color)
  const hue = (baseHue + cyclePos * 360) % 360
  return `hsl(${hue} 85% 55%)`
}

/** Renders one segment (or a single dab, if from === to) with the tool's
 * blend mode / filter / resolved color applied. This is the single function
 * both live drawing and full-canvas replay go through, which is what keeps
 * them pixel-identical — a stroke never looks different than how it was
 * originally painted. */
export function renderSegment(
  ctx: CanvasRenderingContext2D,
  tool: ToolState,
  from: StrokePoint,
  to: StrokePoint,
  traveled: number,
  seed: number,
): void {
  ctx.save()
  if (tool.kind.type === 'brush') {
    ctx.globalCompositeOperation = tool.blendMode
    ctx.filter = tool.filter || 'none'
  } else {
    ctx.globalCompositeOperation = 'source-over'
    ctx.filter = 'none'
  }
  const resolvedTool: ToolState = { ...tool, color: resolveColor(tool, traveled) }
  drawStrokeSegment(ctx, resolvedTool, from, to, { seed, traveled })
  ctx.restore()
}

/** Replays an entire stroke from its point log — used for the initial
 * localStorage restore, resize, and any other full-canvas rebuild. */
export function renderStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  const points = stroke.points
  if (points.length === 0) return

  const baseSeed = hashString(stroke.id)
  // Always render an initial dab at the first point — live drawing does the
  // same on pointerdown (for instant feedback before any movement), so
  // replay has to match it exactly or the stroke would look different after
  // a redraw than it did while being painted.
  renderSegment(ctx, stroke.tool, points[0], points[0], 0, baseSeed)

  let traveled = 0
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]
    const to = points[i]
    renderSegment(ctx, stroke.tool, from, to, traveled, baseSeed + i)
    traveled += distance(from, to)
  }
}
