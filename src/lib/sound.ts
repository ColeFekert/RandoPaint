import { hashString, mulberry32 } from './prng'
import type { ToolState } from '../types'

// Sound effects are synthesized on the fly via the Web Audio API rather than
// loaded from asset files. The pitch/waveform are derived deterministically
// from the current tool state, so the same rolled tool always makes the
// same sound on every stroke — it only changes when a random button (or
// Surprise Mode) actually rerolls the tool.

let audioCtx: AudioContext | null = null

function getCtx(): AudioContext {
  audioCtx ??= new AudioContext()
  return audioCtx
}

const WAVEFORMS: OscillatorType[] = ['sine', 'square', 'triangle', 'sawtooth']

function toolSeed(tool: ToolState): number {
  const key = JSON.stringify({
    kind: tool.kind,
    color: tool.color,
    colorMode: tool.colorMode,
    blendMode: tool.blendMode,
    filter: tool.filter,
    // Bucket size/opacity so the sound isn't sensitive to every stray digit,
    // just meaningfully different rolls.
    size: Math.round(tool.size / 4),
    opacity: Math.round(tool.opacity * 10),
  })
  return hashString(key)
}

/** Plays a short blip whose pitch/timbre is deterministic for a given tool. */
export function playToolSound(tool: ToolState): void {
  try {
    const ctx = getCtx()
    if (ctx.state === 'suspended') void ctx.resume()

    const rng = mulberry32(toolSeed(tool))
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const now = ctx.currentTime

    osc.type = WAVEFORMS[Math.floor(rng() * WAVEFORMS.length)]
    const startFreq = 220 + rng() * 660
    const endFreq = Math.max(40, startFreq * (rng() < 0.5 ? 0.5 : 1.5))
    osc.frequency.setValueAtTime(startFreq, now)
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.15)

    gain.gain.setValueAtTime(0.15, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18)

    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.2)
  } catch {
    // Audio unavailable (autoplay policy, unsupported browser, etc.) — drawing still works.
  }
}
