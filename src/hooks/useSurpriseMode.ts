import { useEffect, useRef } from 'react'
import { pick, randInt } from '../lib/random'
import { useAppStore } from '../state/useAppStore'
import type { RandomizableProp } from '../types'

const MIN_DELAY_MS = 4000
const MAX_DELAY_MS = 14000

// 'brush' and 'effect' both reroll the same tool.kind field, just
// constrained to their own class — they can't both apply on the same tick
// (the second would just silently overwrite the first), so if both are
// checked, one is picked at random each tick instead.
const KIND_PROPS: RandomizableProp[] = ['brush', 'effect']
const OTHER_PROPS: RandomizableProp[] = ['size', 'opacity', 'color', 'style']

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
      const props = OTHER_PROPS.filter((prop) => state.surpriseProps[prop])
      const enabledKindProps = KIND_PROPS.filter((prop) => state.surpriseProps[prop])
      if (enabledKindProps.length > 0) props.push(pick(enabledKindProps))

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
