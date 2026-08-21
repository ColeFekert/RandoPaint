import { useEffect, useRef } from 'react'
import { randInt } from '../lib/random'
import { useAppStore } from '../state/useAppStore'
import type { RandomizableProp } from '../types'

const MIN_DELAY_MS = 4000
const MAX_DELAY_MS = 14000

/** Runs the Surprise Mode timer loop: while active, reroll whichever tool
 * properties are checked (and optionally fire a chaos event) at a random
 * interval. Mount once near the app root. */
export function useSurpriseMode(): void {
  const active = useAppStore((s) => s.surpriseActive)
  const timeoutRef = useRef<number | null>(null)

  useEffect(() => {
    if (!active) return

    function tick(): void {
      const state = useAppStore.getState()
      const props = (Object.keys(state.surpriseProps) as RandomizableProp[]).filter(
        (prop) => state.surpriseProps[prop],
      )
      if (props.length > 0) state.randomize(props)
      if (state.surpriseChaos) state.triggerChaos()

      timeoutRef.current = window.setTimeout(tick, randInt(MIN_DELAY_MS, MAX_DELAY_MS))
    }

    timeoutRef.current = window.setTimeout(tick, randInt(MIN_DELAY_MS, MAX_DELAY_MS))
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
    }
  }, [active])
}
