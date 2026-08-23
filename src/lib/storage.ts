import { BLEND_MODES, BRUSH_SHAPES, COLOR_MODES, EFFECT_TOOLS } from '../types'
import type { Stroke, StrokePoint, ToolKind, ToolState } from '../types'

// Bumped whenever ToolState's shape changes (most recently: kind/color2/
// colorMode/blendMode/filter were added) — old data under a previous key is
// simply never read, rather than crashing on a shape it doesn't expect.
// isValidStroke() below is the second line of defense, for any future
// mismatch that isn't a clean version bump (a hand-edited value, a bug that
// wrote a malformed stroke, etc).
const STROKES_KEY = 'randopaint:strokes:v2'

// Caps how much painting history gets persisted (and therefore replayed on
// the next load). The in-memory strokes array during an active session is
// NOT capped — you never lose anything mid-session — but a long enough
// session's *saved* data, left uncapped, eventually does two bad things: it
// creeps toward localStorage's ~5-10MB quota (silent save failures beyond
// that), and it makes the next page load replay all of it before the app
// becomes interactive. Keeping only the most recent slice bounds both.
const MAX_PERSISTED_STROKES = 300

function isToolKind(value: unknown): value is ToolKind {
  if (typeof value !== 'object' || value === null || !('type' in value)) return false
  const kind = value as { type: unknown }
  if (kind.type === 'brush') {
    return 'shape' in value && typeof (value as { shape: unknown }).shape === 'string' && (BRUSH_SHAPES as readonly string[]).includes((value as { shape: string }).shape)
  }
  if (kind.type === 'effect') {
    return 'effect' in value && typeof (value as { effect: unknown }).effect === 'string' && (EFFECT_TOOLS as readonly string[]).includes((value as { effect: string }).effect)
  }
  return false
}

function isToolState(value: unknown): value is ToolState {
  if (typeof value !== 'object' || value === null) return false
  const tool = value as Record<string, unknown>
  return (
    isToolKind(tool.kind) &&
    typeof tool.size === 'number' &&
    typeof tool.opacity === 'number' &&
    typeof tool.color === 'string' &&
    typeof tool.color2 === 'string' &&
    typeof tool.colorMode === 'string' &&
    (COLOR_MODES as readonly string[]).includes(tool.colorMode) &&
    typeof tool.blendMode === 'string' &&
    (BLEND_MODES as readonly string[]).includes(tool.blendMode as GlobalCompositeOperation) &&
    typeof tool.filter === 'string'
  )
}

function isStrokePoint(value: unknown): value is StrokePoint {
  if (typeof value !== 'object' || value === null) return false
  const point = value as Record<string, unknown>
  return typeof point.x === 'number' && typeof point.y === 'number' && typeof point.pressure === 'number'
}

function isStroke(value: unknown): value is Stroke {
  if (typeof value !== 'object' || value === null) return false
  const stroke = value as Record<string, unknown>
  return (
    typeof stroke.id === 'string' &&
    isToolState(stroke.tool) &&
    Array.isArray(stroke.points) &&
    stroke.points.length > 0 &&
    stroke.points.every(isStrokePoint)
  )
}

export function saveStrokes(strokes: Stroke[]): void {
  try {
    const toPersist = strokes.length > MAX_PERSISTED_STROKES ? strokes.slice(-MAX_PERSISTED_STROKES) : strokes
    localStorage.setItem(STROKES_KEY, JSON.stringify(toPersist))
  } catch {
    // Storage full or unavailable (e.g. private browsing) — drawing still works, just won't persist.
  }
}

export function loadStrokes(): Stroke[] {
  try {
    const raw = localStorage.getItem(STROKES_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    const valid = parsed.filter(isStroke)
    if (valid.length !== parsed.length) {
      // eslint-disable-next-line no-console
      console.warn(
        `RandoPaint: discarded ${parsed.length - valid.length} saved stroke(s) that didn't match the current data format.`,
      )
    }
    return valid
  } catch {
    return []
  }
}

export function clearSavedStrokes(): void {
  try {
    localStorage.removeItem(STROKES_KEY)
  } catch {
    // ignore
  }
}
