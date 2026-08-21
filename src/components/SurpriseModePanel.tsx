import { useAppStore } from '../state/useAppStore'
import type { RandomizableProp } from '../types'

const PROP_LABELS: Record<RandomizableProp, string> = {
  brush: 'Brush shape',
  effect: 'Effect tool',
  size: 'Size',
  opacity: 'Opacity',
  color: 'Color',
  style: 'Style (gradient/blend/filter)',
}

export function SurpriseModePanel({ onClose }: { onClose: () => void }) {
  const surpriseActive = useAppStore((s) => s.surpriseActive)
  const surpriseProps = useAppStore((s) => s.surpriseProps)
  const surpriseChaos = useAppStore((s) => s.surpriseChaos)
  const setSurpriseActive = useAppStore((s) => s.setSurpriseActive)
  const setSurpriseProp = useAppStore((s) => s.setSurpriseProp)
  const setSurpriseChaos = useAppStore((s) => s.setSurpriseChaos)

  return (
    <div className="absolute right-0 top-14 z-30 w-64 rounded-xl border-2 border-slate-200 bg-white p-3 text-sm shadow-lg">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-semibold text-slate-800">Surprise Mode</span>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
          ✕
        </button>
      </div>

      <label className="mb-2 flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1.5">
        <span className="font-medium text-slate-700">Active</span>
        <input
          type="checkbox"
          checked={surpriseActive}
          onChange={(e) => setSurpriseActive(e.target.checked)}
          className="h-4 w-4 accent-fuchsia-600"
        />
      </label>

      <p className="mb-1 text-xs text-slate-500">Randomize these at random intervals:</p>
      <div className="mb-2 space-y-1">
        {(Object.keys(PROP_LABELS) as RandomizableProp[]).map((prop) => (
          <label key={prop} className="flex items-center justify-between px-1 py-0.5">
            <span className="text-slate-700">{PROP_LABELS[prop]}</span>
            <input
              type="checkbox"
              checked={surpriseProps[prop]}
              onChange={(e) => setSurpriseProp(prop, e.target.checked)}
              className="h-4 w-4 accent-fuchsia-600"
            />
          </label>
        ))}
        <label className="flex items-center justify-between px-1 py-0.5">
          <span className="text-slate-700">Chaos events 🌪️</span>
          <input
            type="checkbox"
            checked={surpriseChaos}
            onChange={(e) => setSurpriseChaos(e.target.checked)}
            className="h-4 w-4 accent-fuchsia-600"
          />
        </label>
      </div>

      <p className="text-xs text-slate-400">
        Chaos events only fire automatically here, in Surprise Mode. The 🌪️ toolbar button always stays a
        manual, explicit trigger — no surprising anyone who didn't opt in.
      </p>
    </div>
  )
}
