import { Canvas } from './components/Canvas'
import { Toolbar } from './components/Toolbar'
import { useSurpriseMode } from './hooks/useSurpriseMode'

function App() {
  useSurpriseMode()

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-100">
      <Toolbar />
      <main className="min-h-0 flex-1 p-2">
        <div className="h-full w-full overflow-hidden rounded-2xl border-2 border-slate-200 shadow-inner">
          <Canvas />
        </div>
      </main>
    </div>
  )
}

export default App
