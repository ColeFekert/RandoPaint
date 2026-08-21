import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { drawStrokeSegment } from '../lib/brushes'
import { canvasElementRef } from '../lib/canvasRef'
import { pick, randFloat, randInt, randomColor } from '../lib/random'
import { playRandomBlip } from '../lib/sound'
import { useAppStore } from '../state/useAppStore'
import { BRUSH_TYPES } from '../types'
import type { Stroke, StrokePoint, ToolState } from '../types'

function redrawAll(ctx: CanvasRenderingContext2D, width: number, height: number, strokes: Stroke[]): void {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.restore()

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)

  for (const stroke of strokes) {
    if (stroke.points.length === 1) {
      drawStrokeSegment(ctx, stroke.tool, stroke.points[0], stroke.points[0])
      continue
    }
    for (let i = 1; i < stroke.points.length; i++) {
      drawStrokeSegment(ctx, stroke.tool, stroke.points[i - 1], stroke.points[i])
    }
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

export function Canvas() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const chaosOverlayRef = useRef<HTMLDivElement | null>(null)

  const drawingRef = useRef(false)
  const currentStrokeRef = useRef<Stroke | null>(null)
  const lastPointRef = useRef<StrokePoint | null>(null)

  const strokes = useAppStore((s) => s.strokes)
  const soundEnabled = useAppStore((s) => s.soundEnabled)
  const chaosEvent = useAppStore((s) => s.chaosEvent)
  const addStroke = useAppStore((s) => s.addStroke)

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
      redrawAll(ctx, width, height, useAppStore.getState().strokes)
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  // Redraw whenever the persisted stroke log changes underneath us (e.g. Clear),
  // but not while a stroke is actively being drawn — that's rendered live instead.
  useEffect(() => {
    if (drawingRef.current) return
    const canvas = canvasRef.current
    const container = containerRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !container || !ctx) return
    const { width, height } = container.getBoundingClientRect()
    redrawAll(ctx, width, height, strokes)
  }, [strokes])

  function handlePointerDown(e: ReactPointerEvent<HTMLCanvasElement>): void {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    canvas.setPointerCapture(e.pointerId)
    const tool = useAppStore.getState().tool
    const point = pointFromEvent(canvas, e.nativeEvent)

    drawingRef.current = true
    currentStrokeRef.current = { id: `${Date.now()}-${Math.random()}`, tool, points: [point] }
    lastPointRef.current = point

    drawStrokeSegment(ctx, tool, point, point)
    if (soundEnabled) playRandomBlip()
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
      drawStrokeSegment(ctx, stroke.tool, cursor, point)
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
      return () => window.clearTimeout(t)
    }

    if (chaosEvent.effect === 'shake') {
      canvas.classList.add('animate-chaos-shake')
      const t = window.setTimeout(() => canvas.classList.remove('animate-chaos-shake'), 400)
      return () => window.clearTimeout(t)
    }

    if (chaosEvent.effect === 'flash') {
      const overlay = chaosOverlayRef.current
      if (!overlay) return
      overlay.style.background = randomColor()
      overlay.style.opacity = '0.55'
      const t = window.setTimeout(() => {
        overlay.style.opacity = '0'
      }, 180)
      return () => window.clearTimeout(t)
    }

    if (chaosEvent.effect === 'confetti') {
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const { width, height } = container.getBoundingClientRect()
      const bursts = randInt(20, 40)
      for (let i = 0; i < bursts; i++) {
        const point: StrokePoint = { x: randFloat(0, width), y: randFloat(0, height), pressure: 1 }
        const tool: ToolState = {
          brush: pick(BRUSH_TYPES),
          size: randInt(6, 30),
          opacity: randFloat(0.6, 1),
          color: randomColor(),
        }
        drawStrokeSegment(ctx, tool, point, point)
      }
    }
    return undefined
  }, [chaosEvent])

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
    </div>
  )
}
