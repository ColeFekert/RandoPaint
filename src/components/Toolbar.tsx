import { useState } from 'react'
import type { ReactNode } from 'react'
import { canvasElementRef } from '../lib/canvasRef'
import { useAppStore } from '../state/useAppStore'
import { TOOL_ICONS, toolKindKey } from '../types'
import { SurpriseModePanel } from './SurpriseModePanel'

function ToolButton({
  label,
  onClick,
  active,
  title,
}: {
  label: ReactNode
  onClick: () => void
  active?: boolean
  title: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={`flex h-12 min-w-12 items-center justify-center rounded-xl border-2 px-3 text-xl shadow-sm transition active:scale-95 ${
        active
          ? 'border-fuchsia-500 bg-fuchsia-100 text-fuchsia-700'
          : 'border-slate-200 bg-white text-slate-700 hover:border-fuchsia-300 hover:bg-fuchsia-50'
      }`}
    >
      {label}
    </button>
  )
}

export function Toolbar() {
  const tool = useAppStore((s) => s.tool)
  const randomize = useAppStore((s) => s.randomize)
  const randomizeAll = useAppStore((s) => s.randomizeAll)
  const triggerChaos = useAppStore((s) => s.triggerChaos)
  const clearCanvas = useAppStore((s) => s.clearCanvas)
  const soundEnabled = useAppStore((s) => s.soundEnabled)
  const toggleSound = useAppStore((s) => s.toggleSound)
  const surpriseActive = useAppStore((s) => s.surpriseActive)
  const [surpriseOpen, setSurpriseOpen] = useState(false)

  const kindKey = toolKindKey(tool.kind)
  const kindClass = tool.kind.type === 'brush' ? 'Brush' : 'Effect'

  function handleExport(): void {
    const canvas = canvasElementRef.current
    if (!canvas) return
    const link = document.createElement('a')
    link.download = `randopaint-${Date.now()}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  function handleClear(): void {
    if (window.confirm('Clear the whole canvas? This cannot be undone.')) {
      clearCanvas()
    }
  }

  return (
    <header className="relative z-20 flex flex-wrap items-center gap-2 border-b-2 border-slate-200 bg-white/90 px-3 py-2 backdrop-blur">
      <h1 className="mr-2 shrink-0 text-lg font-black tracking-tight text-fuchsia-600">
        Rando<span className="text-slate-800">Paint</span>
      </h1>

      <div className="flex items-center gap-1.5">
        <ToolButton label="🎨" title="Random color" onClick={() => randomize(['color'])} />
        <ToolButton
          label="🖌️"
          title="Random brush (paints color — round, star, spray, etc.)"
          onClick={() => randomize(['brush'])}
        />
        <ToolButton
          label="🪄"
          title="Random effect tool (works on existing pixels — blur, smear, eraser, etc.)"
          onClick={() => randomize(['effect'])}
        />
        <ToolButton label="📏" title="Random size" onClick={() => randomize(['size'])} />
        <ToolButton label="💧" title="Random opacity" onClick={() => randomize(['opacity'])} />
        <ToolButton
          label="✨"
          title="Random style (gradient/rainbow, blend mode, filter)"
          onClick={() => randomize(['style'])}
        />
        <ToolButton label="🎲" title="Randomize everything" onClick={randomizeAll} />
      </div>

      <div
        className="ml-1 hidden h-10 items-center gap-2 rounded-xl border-2 border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-600 lg:flex"
        title="Current tool"
      >
        <span
          className="inline-block h-5 w-5 rounded-full border border-slate-300"
          style={{ backgroundColor: tool.color, opacity: tool.opacity }}
        />
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
            tool.kind.type === 'brush' ? 'bg-fuchsia-100 text-fuchsia-700' : 'bg-sky-100 text-sky-700'
          }`}
        >
          {kindClass}
        </span>
        <span className="capitalize">
          {TOOL_ICONS[kindKey] ?? ''} {kindKey}
        </span>
        <span>{Math.round(tool.size)}px</span>
        <span>{Math.round(tool.opacity * 100)}%</span>
        <span className="capitalize">{tool.colorMode}</span>
        <span>{tool.blendMode}</span>
      </div>

      <div className="mx-1 h-8 w-px bg-slate-200" />

      <ToolButton label="🌪️" title="Chaos! (one-off surprise effect)" onClick={() => triggerChaos()} />

      <div className="relative">
        <ToolButton
          label="🔀"
          title="Surprise Mode settings"
          active={surpriseActive || surpriseOpen}
          onClick={() => setSurpriseOpen((open) => !open)}
        />
        {surpriseOpen && <SurpriseModePanel onClose={() => setSurpriseOpen(false)} />}
      </div>

      <div className="mx-1 h-8 w-px bg-slate-200" />

      <ToolButton label={soundEnabled ? '🔊' : '🔇'} title="Toggle sound" onClick={toggleSound} />
      <ToolButton label="💾" title="Export as PNG" onClick={handleExport} />
      <ToolButton label="🗑️" title="Clear canvas" onClick={handleClear} />
    </header>
  )
}
