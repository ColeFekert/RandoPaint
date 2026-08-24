import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { canvasElementRef } from '../lib/canvasRef'
import { hashString } from '../lib/prng'
import { pick, randFloat, randInt, randomColor } from '../lib/random'
import { renderSegment, renderStroke } from '../lib/renderStroke'
import { playToolSound } from '../lib/sound'
import { useAppStore } from '../state/useAppStore'
import { BLEND_MODES, COLOR_MODES } from '../types'
import type { Stroke, StrokePoint, ToolState } from '../types'

function clearToWhite(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.restore()

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
}

// Rendering the whole history in one synchronous pass blocks the entire
// page — not just the canvas — for as long as it takes, since it's all one
// JS call stack with nothing to yield to the browser in between. For a
// painting session with a lot of history that's multiple seconds of
// everything (including the toolbar) being unresponsive, which reads
// exactly like "the app is frozen" even though it's just working through a
// backlog. Individual strokes vary hugely in cost (a 3-point tap vs. a
// 2000-point sweep with a heavy effect tool), so chunking by a fixed stroke
// count per frame can't reliably stay under budget — chunking by a time
// budget per frame does, regardless of what mix of strokes it hits.
const FRAME_TIME_BUDGET_MS = 12

/** Rebuilds the canvas from scratch (blank + replay every stroke), spread
 * across animation frames so the page stays responsive throughout. Returns
 * a cancel function — call it if a newer rebuild supersedes this one before
 * it finishes (e.g. a resize while a big initial load is still replaying). */
function redrawAllChunked(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strokes: Stroke[],
  onProgress: (paintedCount: number) => void,
): () => void {
  clearToWhite(ctx, width, height)

  let index = 0
  let cancelled = false
  let frameId = 0

  function step(): void {
    if (cancelled) return
    const start = performance.now()
    while (index < strokes.length && performance.now() - start < FRAME_TIME_BUDGET_MS) {
      renderStroke(ctx, strokes[index])
      index++
    }
    onProgress(index)
    if (index < strokes.length) {
      frameId = requestAnimationFrame(step)
    }
  }

  frameId = requestAnimationFrame(step)
  return () => {
    cancelled = true
    cancelAnimationFrame(frameId)
  }
}

function pointFromEvent(canvas: HTMLCanvasElement, native: PointerEvent): StrokePoint {
  const rect = canvas.getBoundingClientRect()
  return {
    x: native.clientX - rect.left,
    y: native.clientY - rect.top,
    pressure: native.pointerType === 'mouse' ? 1 : native.pressure || 0.5,
  }
}

function distance(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** A single-point "stamp" stroke, logged like any other stroke so it
 * survives redraws (resize, reload) instead of vanishing the next time the
 * canvas gets rebuilt from the stroke log. */
function randomStampStroke(x: number, y: number): Stroke {
  const tool: ToolState = {
    kind: { type: 'brush', shape: pick(['star', 'confetti', 'diamond', 'triangle', 'heart'] as const) },
    size: randInt(6, 30),
    opacity: randFloat(0.6, 1),
    color: randomColor(),
    color2: randomColor(),
    colorMode: pick(COLOR_MODES),
    blendMode: pick(BLEND_MODES),
    filter: 'none',
  }
  return { id: `${Date.now()}-${Math.random()}`, tool, points: [{ x, y, pressure: 1 }] }
}

export function Canvas() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const chaosOverlayRef = useRef<HTMLDivElement | null>(null)

  const drawingRef = useRef(false)
  const currentStrokeRef = useRef<Stroke | null>(null)
  const lastPointRef = useRef<StrokePoint | null>(null)
  const traveledRef = useRef(0)
  const segIndexRef = useRef(0)
  const baseSeedRef = useRef(0)
  // How many entries of the strokes array are already painted onto the
  // canvas bitmap — see the "paint new strokes" effect below for why this
  // matters.
  const paintedCountRef = useRef(0)
  // Cancels an in-progress chunked rebuild, if one is running (e.g. a
  // resize superseding the initial load before it finished).
  const cancelRebuildRef = useRef<(() => void) | null>(null)
  // While a big rebuild is still replaying in the background, block new
  // strokes from starting — avoids the rare race of a hand-drawn stroke
  // landing in the middle of the chunked loader's own progress through
  // older history. Mirrored into React state (rebuildProgress below) purely
  // so the "Thinking and Painting…" indicator can render — the ref stays
  // the source of truth for the synchronous checks in event handlers.
  const rebuildingRef = useRef(false)
  const [rebuildProgress, setRebuildProgress] = useState<{ done: number; total: number } | null>(null)

  const strokes = useAppStore((s) => s.strokes)
  const soundEnabled = useAppStore((s) => s.soundEnabled)
  const chaosEvent = useAppStore((s) => s.chaosEvent)
  const addStroke = useAppStore((s) => s.addStroke)
  const addStrokes = useAppStore((s) => s.addStrokes)

  // Keep the shared canvas element handle (used by the toolbar's Export button) in sync.
  useEffect(() => {
    canvasElementRef.current = canvasRef.current
    return () => {
      canvasElementRef.current = null
    }
  }, [])

  // Size the canvas to fill its container (accounting for devicePixelRatio) and redraw on resize.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    function resize(): void {
      const canvas = canvasRef.current
      const container = containerRef.current
      if (!canvas || !container) return
      const dpr = window.devicePixelRatio || 1
      const { width, height } = container.getBoundingClientRect()
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      cancelRebuildRef.current?.()
      paintedCountRef.current = 0
      const currentStrokes = useAppStore.getState().strokes
      rebuildingRef.current = true
      cancelRebuildRef.current = redrawAllChunked(ctx, width, height, currentStrokes, (count) => {
        paintedCountRef.current = count
        const finished = count >= currentStrokes.length
        // No pre-emptive "show immediately, hide once we know better" — a
        // rebuild that fits in one frame (the overwhelming common case;
        // even tens of thousands of points usually do) reports "finished"
        // on this very first progress call, so the indicator never shows
        // at all for it. It only appears once we've *observed* that a
        // frame's budget genuinely wasn't enough — evidence, not a guess
        // at a stroke-count threshold that doesn't actually correlate with
        // how expensive those strokes are to render.
        setRebuildProgress(finished ? null : { done: count, total: currentStrokes.length })
        if (finished) {
          rebuildingRef.current = false
          cancelRebuildRef.current = null
        }
      })
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    return () => {
      observer.disconnect()
      cancelRebuildRef.current?.()
    }
  }, [])

  // Paint whatever's new in the stroke log since we last painted — NOT a
  // full replay. A stroke drawn by hand here was already painted pixel by
  // pixel live during the drag (see endStroke, which bumps paintedCountRef
  // immediately after logging it), so there's nothing left to do for it.
  // The only strokes this actually needs to paint are ones that arrived
  // without ever being live-drawn in this session — a chaos confetti burst
  // (addStrokes) being the one case. A full redrawAll() here would replay
  // the *entire* history on every single stroke, which is fine for a
  // handful of strokes but turns painting a long session into an O(n²)
  // slog — exactly what caused the freeze after a lot of drawing.
  useEffect(() => {
    if (drawingRef.current) return
    const canvas = canvasRef.current
    const container = containerRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !container || !ctx) return

    if (strokes.length < paintedCountRef.current) {
      // Shrank — only happens via Clear. A blank canvas is instant either
      // way (there's nothing to replay), so no need for the chunked path.
      cancelRebuildRef.current?.()
      rebuildingRef.current = false
      setRebuildProgress(null)
      const { width, height } = container.getBoundingClientRect()
      clearToWhite(ctx, width, height)
      paintedCountRef.current = strokes.length
      return
    }

    if (rebuildingRef.current) return // let the in-progress chunked rebuild catch up on its own
    for (let i = paintedCountRef.current; i < strokes.length; i++) {
      renderStroke(ctx, strokes[i])
    }
    paintedCountRef.current = strokes.length
  }, [strokes])

  function handlePointerDown(e: ReactPointerEvent<HTMLCanvasElement>): void {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    // A big painting's still loading in — let it finish rather than risk a
    // new stroke landing mid-replay (see the chunked rebuild above).
    if (rebuildingRef.current) return

    canvas.setPointerCapture(e.pointerId)
    const tool = useAppStore.getState().tool
    const point = pointFromEvent(canvas, e.nativeEvent)

    drawingRef.current = true
    const stroke: Stroke = { id: `${Date.now()}-${Math.random()}`, tool, points: [point] }
    currentStrokeRef.current = stroke
    lastPointRef.current = point
    traveledRef.current = 0
    segIndexRef.current = 1
    baseSeedRef.current = hashString(stroke.id)

    // Initial dab, matching renderStroke's replay of a single-point (or
    // just-started) stroke exactly — see renderStroke.ts for why that match
    // matters.
    renderSegment(ctx, tool, point, point, 0, baseSeedRef.current)
    if (soundEnabled) playToolSound(tool)
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLCanvasElement>): void {
    const stroke = currentStrokeRef.current
    const lastPoint = lastPointRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!drawingRef.current || !stroke || !lastPoint || !canvas || !ctx) return

    let cursor = lastPoint
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]
    for (const native of events) {
      const point = pointFromEvent(canvas, native)
      renderSegment(ctx, stroke.tool, cursor, point, traveledRef.current, baseSeedRef.current + segIndexRef.current)
      traveledRef.current += distance(cursor, point)
      segIndexRef.current += 1
      stroke.points.push(point)
      cursor = point
    }
    lastPointRef.current = cursor
  }

  function endStroke(e: ReactPointerEvent<HTMLCanvasElement>): void {
    const stroke = currentStrokeRef.current
    if (!drawingRef.current || !stroke) return
    drawingRef.current = false
    canvasRef.current?.releasePointerCapture(e.pointerId)
    addStroke(stroke)
    // This stroke was already painted live, segment by segment, during the
    // drag — mark it painted so the "paint new strokes" effect above
    // doesn't redundantly render it again (which for a semi-transparent
    // stroke would also visibly double it up, not just waste time).
    paintedCountRef.current += 1
    currentStrokeRef.current = null
    lastPointRef.current = null
  }

  // React to chaos events triggered from the toolbar (or Surprise Mode).
  useEffect(() => {
    if (!chaosEvent) return
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    if (chaosEvent.effect === 'invert') {
      canvas.style.filter = 'invert(1) hue-rotate(180deg)'
      const t = window.setTimeout(() => {
        canvas.style.filter = ''
      }, 500)
      // If another chaos event fires before this one's timeout, React runs
      // this cleanup first — clearing just the timer (and not the style
      // too) would leave the canvas permanently inverted, since nothing
      // would ever reset it back.
      return () => {
        window.clearTimeout(t)
        canvas.style.filter = ''
      }
    }

    if (chaosEvent.effect === 'shake') {
      canvas.classList.add('animate-chaos-shake')
      const t = window.setTimeout(() => canvas.classList.remove('animate-chaos-shake'), 400)
      return () => {
        window.clearTimeout(t)
        canvas.classList.remove('animate-chaos-shake')
      }
    }

    if (chaosEvent.effect === 'flash') {
      const overlay = chaosOverlayRef.current
      if (!overlay) return
      overlay.style.background = randomColor()
      overlay.style.opacity = '0.55'
      const t = window.setTimeout(() => {
        overlay.style.opacity = '0'
      }, 180)
      return () => {
        window.clearTimeout(t)
        overlay.style.opacity = '0'
      }
    }

    if (chaosEvent.effect === 'confetti') {
      // Logged as real strokes (via addStrokes) rather than drawn directly
      // to the canvas — otherwise the burst would vanish the next time
      // anything triggers a full redraw (e.g. the very next brush stroke),
      // since redraw rebuilds the canvas purely from the stroke log.
      const { width, height } = container.getBoundingClientRect()
      const bursts = randInt(20, 40)
      const newStrokes: Stroke[] = []
      for (let i = 0; i < bursts; i++) {
        newStrokes.push(randomStampStroke(randFloat(0, width), randFloat(0, height)))
      }
      addStrokes(newStrokes)
    }
    return undefined
  }, [chaosEvent, addStrokes])

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-white">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        className="block h-full w-full touch-none"
      />
      <div
        ref={chaosOverlayRef}
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
      />
      {rebuildProgress && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/40">
          <div className="flex items-center gap-3 rounded-xl border-2 border-fuchsia-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-lg">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-fuchsia-300 border-t-fuchsia-600" />
            <span>
              Thinking and Painting…
              {rebuildProgress.total > 0 && (
                <span className="ml-1 tabular-nums text-slate-400">
                  {Math.round((rebuildProgress.done / rebuildProgress.total) * 100)}%
                </span>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
