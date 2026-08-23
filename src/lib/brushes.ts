import { mulberry32 } from './prng'
import type { EffectTool, StrokePoint, ToolState } from '../types'

/** Per-segment context threaded through every brush/effect: `seed` gives
 * stamp-style brushes deterministic "randomness" that reproduces
 * pixel-identically on redraw, and `traveled` is the cumulative distance
 * from the stroke's start (used for seamless dash patterns, gradients, etc). */
export interface SegmentContext {
  seed: number
  traveled: number
}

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

function devicePixelRatio(): number {
  return window.devicePixelRatio || 1
}

// ---------------------------------------------------------------------------
// Paint brushes
// ---------------------------------------------------------------------------

// Note: none of the functions below call ctx.save()/restore() themselves,
// even though most of them set fillStyle/strokeStyle/globalAlpha/etc. —
// renderStroke.ts's renderSegment() already wraps *every* call into
// drawStrokeSegment in its own save()/restore(), so per-function pairs here
// would just be redundant nesting paid on every single stamp/segment of
// every stroke. The exceptions that still save/restore themselves
// (applyBlurStamp, drawHeart) do so because they run *multiple times within
// one segment* via eachStampAlong and use clip()/transforms that would
// otherwise stack up across those repeated calls — that isolation is real,
// not redundant.

function drawLineSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
  cap: CanvasLineCap,
): void {
  ctx.globalAlpha = tool.opacity
  ctx.strokeStyle = tool.color
  ctx.lineCap = cap
  ctx.lineJoin = cap === 'square' ? 'miter' : 'round'
  ctx.lineWidth = widthFor(tool, (from.pressure + to.pressure) / 2)
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
}

function drawDashedSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
  seg: SegmentContext,
): void {
  const width = widthFor(tool, (from.pressure + to.pressure) / 2)
  ctx.globalAlpha = tool.opacity
  ctx.strokeStyle = tool.color
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1, width * 0.6)
  ctx.setLineDash([width * 1.4, width * 1.2])
  ctx.lineDashOffset = -seg.traveled
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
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

  ctx.globalAlpha = tool.opacity
  ctx.fillStyle = tool.color
  ctx.beginPath()
  ctx.moveTo(from.x - dx, from.y - dy)
  ctx.lineTo(from.x + dx, from.y + dy)
  ctx.lineTo(to.x + dx, to.y + dy)
  ctx.lineTo(to.x - dx, to.y - dy)
  ctx.closePath()
  ctx.fill()
}

/** Walks from `from` to `to` in fixed-distance steps, calling `place` at
 * each — used by stamp-style brushes/effects so fast strokes still get
 * continuous coverage instead of gaps between pointer events. */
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
  seg: SegmentContext,
): void {
  const rng = mulberry32(seg.seed)
  ctx.fillStyle = tool.color
  eachStampAlong(from, to, Math.max(4, tool.size * 0.25), (x, y, pressure) => {
    const radius = widthFor(tool, pressure)
    const dots = 3 + Math.floor(rng() * 6)
    for (let i = 0; i < dots; i++) {
      const angle = rng() * Math.PI * 2
      const r = rng() * radius
      ctx.globalAlpha = tool.opacity * (0.4 + rng() * 0.6)
      ctx.beginPath()
      ctx.arc(x + Math.cos(angle) * r, y + Math.sin(angle) * r, 0.5 + rng(), 0, Math.PI * 2)
      ctx.fill()
    }
  })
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
  seg: SegmentContext,
): void {
  const rng = mulberry32(seg.seed)
  ctx.fillStyle = tool.color
  ctx.globalAlpha = tool.opacity
  eachStampAlong(from, to, Math.max(6, tool.size * 0.9), (x, y, pressure) => {
    drawStar(ctx, x, y, widthFor(tool, pressure) / 1.6, rng() * Math.PI * 2)
  })
}

function drawPolygon(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, sides: number, rotation: number): void {
  ctx.beginPath()
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * Math.PI * 2
    const px = x + Math.cos(a) * radius
    const py = y + Math.sin(a) * radius
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
}

function drawPolygonSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
  seg: SegmentContext,
  sides: number,
): void {
  const rng = mulberry32(seg.seed)
  ctx.fillStyle = tool.color
  ctx.globalAlpha = tool.opacity
  eachStampAlong(from, to, Math.max(6, tool.size * 0.8), (x, y, pressure) => {
    drawPolygon(ctx, x, y, widthFor(tool, pressure) / 1.6, sides, rng() * Math.PI * 2)
  })
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rotation: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.scale(size / 16, size / 16)
  ctx.beginPath()
  ctx.moveTo(0, 4)
  ctx.bezierCurveTo(0, 2, -2, 0, -5, 0)
  ctx.bezierCurveTo(-9, 0, -9, 5, -9, 5)
  ctx.bezierCurveTo(-9, 8, -6, 11, 0, 15)
  ctx.bezierCurveTo(6, 11, 9, 8, 9, 5)
  ctx.bezierCurveTo(9, 5, 9, 0, 5, 0)
  ctx.bezierCurveTo(2, 0, 0, 2, 0, 4)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawHeartSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
  seg: SegmentContext,
): void {
  const rng = mulberry32(seg.seed)
  ctx.fillStyle = tool.color
  ctx.globalAlpha = tool.opacity
  eachStampAlong(from, to, Math.max(8, tool.size), (x, y, pressure) => {
    drawHeart(ctx, x, y, widthFor(tool, pressure), (rng() - 0.5) * 0.6)
  })
}

function drawConfettiSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
  seg: SegmentContext,
): void {
  const rng = mulberry32(seg.seed)
  ctx.globalAlpha = tool.opacity
  eachStampAlong(from, to, Math.max(6, tool.size * 0.6), (x, y, pressure) => {
    const radius = widthFor(tool, pressure) * 0.6
    const shapeRoll = rng()
    ctx.fillStyle = rng() < 0.5 ? tool.color : tool.color2
    const rotation = rng() * Math.PI * 2
    if (shapeRoll < 0.34) drawPolygon(ctx, x, y, radius, 3, rotation)
    else if (shapeRoll < 0.67) drawPolygon(ctx, x, y, radius, 4, rotation)
    else {
      ctx.beginPath()
      ctx.arc(x, y, radius * 0.7, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

function drawHairySegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
  seg: SegmentContext,
): void {
  const rng = mulberry32(seg.seed)
  const width = widthFor(tool, (from.pressure + to.pressure) / 2)
  const strands = 4 + Math.floor(rng() * 4)
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const nx = Math.cos(angle + Math.PI / 2)
  const ny = Math.sin(angle + Math.PI / 2)

  ctx.strokeStyle = tool.color
  ctx.lineCap = 'round'
  for (let i = 0; i < strands; i++) {
    const offset = (rng() - 0.5) * width
    ctx.globalAlpha = tool.opacity * (0.3 + rng() * 0.5)
    ctx.lineWidth = Math.max(0.5, width * 0.08)
    ctx.beginPath()
    ctx.moveTo(from.x + nx * offset, from.y + ny * offset)
    ctx.lineTo(to.x + nx * offset, to.y + ny * offset)
    ctx.stroke()
  }
}

// ---------------------------------------------------------------------------
// Effect tools — manipulate existing pixels instead of depositing color.
// getImageData/putImageData ignore the canvas's current transform (they work
// in raw backing-store pixels), so these convert logical coordinates to
// device pixels via devicePixelRatio() before touching pixel data.
// ---------------------------------------------------------------------------

function drawEraserSegment(ctx: CanvasRenderingContext2D, from: StrokePoint, to: StrokePoint, tool: ToolState): void {
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = widthFor(tool, (from.pressure + to.pressure) / 2)
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
}

function applyBlurStamp(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  const dpr = devicePixelRatio()
  const cw = ctx.canvas.width
  const ch = ctx.canvas.height

  // Redrawing the *entire* canvas through a blur filter for every single
  // stamp along a stroke is O(canvas size) work repeated dozens of times
  // per drag — easily enough to lock up the tab on a normal HiDPI display.
  // Only the small region around this stamp (plus a little padding, since
  // blur needs surrounding pixels for a correct result at the edges) needs
  // to be touched.
  const padding = radius * 1.5
  const leftDev = Math.max(0, Math.floor((x - radius - padding) * dpr))
  const topDev = Math.max(0, Math.floor((y - radius - padding) * dpr))
  const rightDev = Math.min(cw, Math.ceil((x + radius + padding) * dpr))
  const bottomDev = Math.min(ch, Math.ceil((y + radius + padding) * dpr))
  const wDev = rightDev - leftDev
  const hDev = bottomDev - topDev
  if (wDev <= 0 || hDev <= 0) return

  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.clip()
  ctx.filter = `blur(${Math.max(1, radius * 0.3)}px)`
  ctx.drawImage(
    ctx.canvas,
    leftDev,
    topDev,
    wDev,
    hDev,
    leftDev / dpr,
    topDev / dpr,
    wDev / dpr,
    hDev / dpr,
  )
  ctx.restore()
}

function drawBlurSegment(ctx: CanvasRenderingContext2D, from: StrokePoint, to: StrokePoint, tool: ToolState): void {
  eachStampAlong(from, to, Math.max(6, tool.size * 0.7), (x, y, pressure) => {
    applyBlurStamp(ctx, x, y, widthFor(tool, pressure))
  })
}

function applyInvertStamp(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  // Every stamp in a drawInvertSegment call wants the same
  // compositeOperation/fillStyle, so — unlike applyBlurStamp's clip() —
  // there's nothing here that needs isolating between repeated calls; the
  // outer renderSegment save/restore is enough.
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.globalCompositeOperation = 'difference'
  ctx.fillStyle = '#ffffff'
  ctx.fill()
}

function drawInvertSegment(ctx: CanvasRenderingContext2D, from: StrokePoint, to: StrokePoint, tool: ToolState): void {
  eachStampAlong(from, to, Math.max(6, tool.size * 0.7), (x, y, pressure) => {
    applyInvertStamp(ctx, x, y, widthFor(tool, pressure))
  })
}

function drawSmearSegment(ctx: CanvasRenderingContext2D, from: StrokePoint, to: StrokePoint, tool: ToolState): void {
  // Only clips once per call (unlike applyBlurStamp, this isn't called
  // repeatedly within one segment via eachStampAlong), so there's no risk
  // of the clip region stacking — the outer renderSegment restore() is
  // enough to remove it before the next segment.
  const dpr = devicePixelRatio()
  const radius = widthFor(tool, (from.pressure + to.pressure) / 2)
  const size = radius * 2
  ctx.beginPath()
  ctx.arc(to.x, to.y, radius, 0, Math.PI * 2)
  ctx.clip()
  ctx.globalAlpha = Math.min(1, Math.max(0.1, tool.opacity))
  const sx = (from.x - radius) * dpr
  const sy = (from.y - radius) * dpr
  const sSize = size * dpr
  ctx.drawImage(ctx.canvas, sx, sy, sSize, sSize, to.x - radius, to.y - radius, size, size)
}

/** Shared bounding-box + circular-mask setup for the pixel-quantizing effects
 * (pixelate, posterize), which read/write raw ImageData and so can't rely on
 * ctx.clip() to keep the effect circular. */
function withCircularPixels(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  apply: (data: ImageData, w: number, h: number, cx: number, cy: number, radiusDev: number) => void,
): void {
  const dpr = devicePixelRatio()
  const cw = ctx.canvas.width
  const ch = ctx.canvas.height
  const l = Math.max(0, Math.floor((x - radius) * dpr))
  const t = Math.max(0, Math.floor((y - radius) * dpr))
  const r = Math.min(cw, Math.ceil((x + radius) * dpr))
  const b = Math.min(ch, Math.ceil((y + radius) * dpr))
  const w = r - l
  const h = b - t
  if (w <= 0 || h <= 0) return
  const data = ctx.getImageData(l, t, w, h)
  apply(data, w, h, x * dpr - l, y * dpr - t, radius * dpr)
  ctx.putImageData(data, l, t)
}

function applyPixelateStamp(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  withCircularPixels(ctx, x, y, radius, (data, w, h, cx, cy, radiusDev) => {
    const block = Math.max(2, Math.round(radiusDev / 4))
    for (let by = 0; by < h; by += block) {
      for (let bx = 0; bx < w; bx += block) {
        const bw = Math.min(block, w - bx)
        const bh = Math.min(block, h - by)
        let rSum = 0
        let gSum = 0
        let bSum = 0
        let aSum = 0
        let count = 0
        for (let yy = 0; yy < bh; yy++) {
          for (let xx = 0; xx < bw; xx++) {
            const idx = ((by + yy) * w + (bx + xx)) * 4
            rSum += data.data[idx]
            gSum += data.data[idx + 1]
            bSum += data.data[idx + 2]
            aSum += data.data[idx + 3]
            count++
          }
        }
        const avgR = rSum / count
        const avgG = gSum / count
        const avgB = bSum / count
        const avgA = aSum / count
        for (let yy = 0; yy < bh; yy++) {
          for (let xx = 0; xx < bw; xx++) {
            const px = bx + xx
            const py = by + yy
            const dx = px - cx
            const dy = py - cy
            if (dx * dx + dy * dy > radiusDev * radiusDev) continue
            const idx = (py * w + px) * 4
            data.data[idx] = avgR
            data.data[idx + 1] = avgG
            data.data[idx + 2] = avgB
            data.data[idx + 3] = avgA
          }
        }
      }
    }
  })
}

function drawPixelateSegment(ctx: CanvasRenderingContext2D, from: StrokePoint, to: StrokePoint, tool: ToolState): void {
  eachStampAlong(from, to, Math.max(8, tool.size), (x, y, pressure) => {
    applyPixelateStamp(ctx, x, y, widthFor(tool, pressure))
  })
}

const POSTERIZE_LEVELS = 4

function applyPosterizeStamp(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  withCircularPixels(ctx, x, y, radius, (data, w, h, cx, cy, radiusDev) => {
    const step = 255 / (POSTERIZE_LEVELS - 1)
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const dx = px - cx
        const dy = py - cy
        if (dx * dx + dy * dy > radiusDev * radiusDev) continue
        const idx = (py * w + px) * 4
        data.data[idx] = Math.round(Math.round(data.data[idx] / step) * step)
        data.data[idx + 1] = Math.round(Math.round(data.data[idx + 1] / step) * step)
        data.data[idx + 2] = Math.round(Math.round(data.data[idx + 2] / step) * step)
      }
    }
  })
}

function drawPosterizeSegment(ctx: CanvasRenderingContext2D, from: StrokePoint, to: StrokePoint, tool: ToolState): void {
  eachStampAlong(from, to, Math.max(8, tool.size), (x, y, pressure) => {
    applyPosterizeStamp(ctx, x, y, widthFor(tool, pressure))
  })
}

function drawEffectSegment(
  ctx: CanvasRenderingContext2D,
  effect: EffectTool,
  from: StrokePoint,
  to: StrokePoint,
  tool: ToolState,
): void {
  switch (effect) {
    case 'eraser':
      drawEraserSegment(ctx, from, to, tool)
      break
    case 'blur':
      drawBlurSegment(ctx, from, to, tool)
      break
    case 'invert':
      drawInvertSegment(ctx, from, to, tool)
      break
    case 'smear':
      drawSmearSegment(ctx, from, to, tool)
      break
    case 'pixelate':
      drawPixelateSegment(ctx, from, to, tool)
      break
    case 'posterize':
      drawPosterizeSegment(ctx, from, to, tool)
      break
  }
}

// ---------------------------------------------------------------------------
// Dispatch
// ---------------------------------------------------------------------------

/** Draws one segment of a stroke using whichever brush/effect is active.
 * Calling this with `from === to` (or an identical point) renders a single
 * dab — used for clicks/taps with no movement. */
export function drawStrokeSegment(
  ctx: CanvasRenderingContext2D,
  tool: ToolState,
  from: StrokePoint,
  to: StrokePoint,
  seg: SegmentContext,
): void {
  if (tool.kind.type === 'effect') {
    drawEffectSegment(ctx, tool.kind.effect, from, to, tool)
    return
  }

  switch (tool.kind.shape) {
    case 'round':
      drawLineSegment(ctx, from, to, tool, 'round')
      break
    case 'square':
      drawLineSegment(ctx, from, to, tool, 'square')
      break
    case 'triangle':
      drawPolygonSegment(ctx, from, to, tool, seg, 3)
      break
    case 'diamond':
      drawPolygonSegment(ctx, from, to, tool, seg, 4)
      break
    case 'calligraphy':
      drawCalligraphySegment(ctx, from, to, tool)
      break
    case 'spray':
      drawSpraySegment(ctx, from, to, tool, seg)
      break
    case 'star':
      drawStarSegment(ctx, from, to, tool, seg)
      break
    case 'heart':
      drawHeartSegment(ctx, from, to, tool, seg)
      break
    case 'confetti':
      drawConfettiSegment(ctx, from, to, tool, seg)
      break
    case 'dashed':
      drawDashedSegment(ctx, from, to, tool, seg)
      break
    case 'hairy':
      drawHairySegment(ctx, from, to, tool, seg)
      break
  }
}
