// GSAP, loaded after the first paint (its own chunk), and the app's one motion grammar: a sign arrives with a headlight
// sheen, the gantry's lines rerank in place, the road surges on a route change. Content never waits for it: until the
// chunk is in, and under prefers-reduced-motion, everything simply shows in its finished state.
import { useEffect, useLayoutEffect, type RefObject } from 'react'

type Gsap = typeof import('gsap').gsap
type FlipT = typeof import('gsap/Flip').Flip
export interface Motion { gsap: Gsap; Flip: FlipT }

let mod: Motion | null = null
let loading: Promise<Motion> | null = null

export function loadMotion(): Promise<Motion> {
  loading ??= Promise.all([import('gsap'), import('gsap/Flip')]).then(([g, f]) => {
    g.gsap.registerPlugin(f.Flip)
    // a stalled or throttled frame (a busy phone, a background tab) jumps an entrance to where it should be, never
    // replays it in slow motion: a sign is never left half-faded
    g.gsap.ticker.lagSmoothing(0)
    mod = { gsap: g.gsap, Flip: f.Flip }
    return mod
  })
  return loading
}
/** GSAP if it has already arrived (never waits: a late entrance would move content the reader is already reading) */
export const motionNow = () => mod
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A sign arrives: it rises the last few pixels into place while a headlight sheen crosses it once.
 *  The finished state is the default; the entrance only plays when GSAP is ready and motion is allowed. */
export function useArrive(ref: RefObject<HTMLElement | null>, key: unknown) {
  useLayoutEffect(() => {
    const m = motionNow()
    const el = ref.current
    if (!m || !el) return
    const mm = m.gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = m.gsap.timeline({ defaults: { ease: 'expo.out' } })
      tl.from(el, { y: 16, scale: 0.985, opacity: 0.35, duration: 0.75, clearProps: 'transform,opacity' })
      const sheen = el.querySelector<HTMLElement>(':scope > .sheen')
      if (sheen) tl.fromTo(sheen, { xPercent: -110 }, { xPercent: 110, duration: 1.25, ease: 'power2.out' }, 0.16)
    })
    return () => mm.revert()
  }, [ref, key])
}

/** Start fetching GSAP once the page has painted. */
export function usePreloadMotion() {
  useEffect(() => {
    const go = () => { loadMotion().catch(() => { /* no motion: the finished states stay */ }) }
    const idle = (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => number }).requestIdleCallback
    if (idle) idle(go, { timeout: 1200 })
    else setTimeout(go, 300)
  }, [])
}
