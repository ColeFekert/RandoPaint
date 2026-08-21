import type { Stroke } from '../types'

const STROKES_KEY = 'randopaint:strokes:v1'

export function saveStrokes(strokes: Stroke[]): void {
  try {
    localStorage.setItem(STROKES_KEY, JSON.stringify(strokes))
  } catch {
    // Storage full or unavailable (e.g. private browsing) — drawing still works, just won't persist.
  }
}

export function loadStrokes(): Stroke[] {
  try {
    const raw = localStorage.getItem(STROKES_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Stroke[]) : []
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
