// Sound effects are synthesized on the fly via the Web Audio API rather than
// loaded from asset files — keeps the app dependency-free and every blip
// naturally comes out a little different, which fits RandoPaint's theme.

let audioCtx: AudioContext | null = null

function getCtx(): AudioContext {
  audioCtx ??= new AudioContext()
  return audioCtx
}

const WAVEFORMS: OscillatorType[] = ['sine', 'square', 'triangle', 'sawtooth']

/** Plays a short, randomly-pitched blip. Intended to fire on stroke start. */
export function playRandomBlip(): void {
  try {
    const ctx = getCtx()
    if (ctx.state === 'suspended') void ctx.resume()

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const now = ctx.currentTime

    osc.type = WAVEFORMS[randIndex(WAVEFORMS.length)]
    const startFreq = 220 + Math.random() * 660
    const endFreq = Math.max(40, startFreq * (Math.random() < 0.5 ? 0.5 : 1.5))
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

function randIndex(length: number): number {
  return Math.floor(Math.random() * length)
}
