import { useCallback, useEffect, useRef } from 'react'

/** Long enough to work a problem out on paper, short enough to leave out a page that was left open. */
const STILL_THERE = 5 * 60 * 1000
const SIGNS_OF_LIFE = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const

/** Counts the seconds someone spends on a lesson: while it is on screen and they are still there. */
export function useActiveTime(lessonId: string, counting: boolean) {
  const time = useRef({ lessonId, seconds: 0 })
  const lastSeen = useRef(0)

  useEffect(() => {
    if (!counting) return
    const seen = () => { lastSeen.current = Date.now() }
    seen()
    const tick = setInterval(() => {
      if (!document.hidden && Date.now() - lastSeen.current < STILL_THERE) time.current.seconds += 1
    }, 1000)
    SIGNS_OF_LIFE.forEach(sign => window.addEventListener(sign, seen, { passive: true, capture: true }))
    return () => {
      clearInterval(tick)
      SIGNS_OF_LIFE.forEach(sign => window.removeEventListener(sign, seen, { capture: true }))
    }
  }, [counting, lessonId])

  /** Carries on from the time saved on earlier visits. */
  const resumeFrom = useCallback((saved: unknown) => {
    const before = typeof saved === 'number' ? saved : 0
    const sameLesson = time.current.lessonId === lessonId
    time.current = { lessonId, seconds: Math.max(before, sameLesson ? time.current.seconds : 0) }
  }, [lessonId])

  const activeSeconds = useCallback(() => time.current.seconds, [])
  return { activeSeconds, resumeFrom }
}
