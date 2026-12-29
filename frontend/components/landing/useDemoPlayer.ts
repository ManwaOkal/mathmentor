import { useCallback, useEffect, useRef, useState } from 'react'

/** One moment of a demo: what is on screen, and how long before the next one. */
export interface Frame<S> {
  state: S
  hold: number
}

// Small fixed variations, so typing has a human rhythm but is the same each time
const RHYTHM = [0, 20, -12, 28, 6, -16, 14, 34, -8, 22]

function keystrokeDelay(char: string, index: number) {
  let delay = 40 + RHYTHM[(index * 7) % RHYTHM.length]
  if (char === ' ') delay += 16
  if (char === ',') delay += 130
  if (/[.?!]/.test(char)) delay += 220
  return delay
}

/** Frames that type `text` one character at a time. */
export function typeText<S>(text: string, toState: (typed: string) => S): Frame<S>[] {
  return Array.from(text, (char, index) => ({
    state: toState(text.slice(0, index + 1)),
    hold: keystrokeDelay(char, index),
  }))
}

/**
 * Plays frames in order while the demo is on screen, and pauses when it is
 * not, or while `paused`. Visitors who ask for reduced motion go straight to
 * the last frame, as do demos that start `finished`. `frames` must be a
 * constant defined outside the component.
 */
export function useDemoPlayer<S>(frames: Frame<S>[], { finished = false, paused = false } = {}) {
  const ref = useRef<HTMLDivElement>(null)
  const last = frames.length - 1
  const [index, setIndex] = useState(finished ? last : 0)
  const [run, setRun] = useState(0)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIndex(last)
      return
    }
    const node = ref.current
    if (!node || !('IntersectionObserver' in window)) {
      setInView(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [last])

  useEffect(() => {
    if (!inView || paused || index >= last) return
    const timer = setTimeout(() => setIndex(index + 1), frames[index].hold)
    return () => clearTimeout(timer)
  }, [frames, inView, paused, index, last])

  const replay = useCallback(() => {
    setInView(true)
    setIndex(0)
    setRun((n) => n + 1)
  }, [])

  const jumpTo = useCallback((frame: number) => {
    setInView(true)
    setIndex(frame)
  }, [])

  /** For a visitor who presses a button before the demo does: moves ahead to the next matching moment. */
  const skipTo = (matches: (state: S) => boolean) => {
    const next = frames.findIndex((frame, n) => n > index && matches(frame.state))
    if (next > index) jumpTo(next)
  }

  return { ref, state: frames[index].state, done: index === last, run, replay, jumpTo, skipTo }
}
