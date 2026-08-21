import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { clearSavedStrokes } from '../lib/storage'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/** Catches render/lifecycle errors anywhere below it. Without this, React
 * unmounts the *entire* app on any uncaught error (e.g. a future data-shape
 * change hitting old localStorage data again) — blank white page, nothing
 * clickable, no way to recover short of manually clearing site data. This
 * gives the user a working "reset & reload" button instead. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('RandoPaint crashed:', error, info.componentStack)
  }

  handleReset = (): void => {
    clearSavedStrokes()
    window.location.reload()
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children

    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-slate-100 p-6 text-center">
        <div className="text-5xl">🎨💥</div>
        <h1 className="text-xl font-black text-slate-800">RandoPaint hit a snag</h1>
        <p className="max-w-md text-sm text-slate-600">
          Something the app didn't expect crashed the page — most likely a saved painting from an older
          version. Resetting clears your saved (auto-saved) painting and reloads.
        </p>
        <pre className="max-w-md overflow-x-auto rounded-lg bg-slate-200 p-2 text-left text-xs text-slate-500">
          {this.state.error.message}
        </pre>
        <button
          type="button"
          onClick={this.handleReset}
          className="rounded-xl border-2 border-fuchsia-500 bg-fuchsia-100 px-4 py-2 text-sm font-semibold text-fuchsia-700 shadow-sm transition hover:bg-fuchsia-200 active:scale-95"
        >
          Reset &amp; reload
        </button>
      </div>
    )
  }
}
