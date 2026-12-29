import { TEACHER } from '../demoUi'
import { typeText, type Frame } from '../useDemoPlayer'

/** What a demo lesson is made of. `View` is what its picture can show. */
export interface Lesson<View> {
  title: string
  /** Describes the lesson to screen readers */
  about: string
  plan: string[]
  lines: Line<View>[]
  /** The quick answers to the last line, and what the tutor says to each */
  answers: { text: string; feedback: string; correct?: boolean }[]
  /** What the visitor can ask once they have answered */
  followUps: { ask: string; reply: React.ReactNode[]; view: View }[]
  Picture: React.ComponentType<{ view: View; solved: boolean }>
  /** What is in the picture, and its result */
  caption: (view: View, solved: boolean) => [React.ReactNode, React.ReactNode]
  /** Something to play with, opened from the picture */
  Explorer: React.ComponentType<{ onClose: () => void }>
}

export type Line<View> =
  | { from: 'student'; text: string }
  | {
      from: 'tutor'
      /** Words and formulas, revealed one after another */
      parts: React.ReactNode[]
      /** The step of the plan and the picture from this line on */
      step?: number
      view?: View
      /** Pictures to go through once the line has been read, and how long to show each */
      then?: { view: View; hold: number }[]
      /** Extra time to look before the lesson goes on */
      pause?: number
    }

export interface LessonState<View> {
  shown: number
  draft: string
  sending: boolean
  thinking: boolean
  step: number
  view: View
}

export const STUDENT = 'Millicent'
export const HELLO = `Hi ${STUDENT}! ${TEACHER} prepared this lesson for you.`
export const WORD_MS = 48

/** Splits text into words so each can fade in on its own. */
export const toWords = (parts: React.ReactNode[]) => parts.flatMap((part) => (typeof part === 'string' ? part.split(' ') : [part]))

/** Turns a conversation into the moments that play it. */
export function playLesson<View>(lines: Line<View>[], first: View): Frame<LessonState<View>>[] {
  const frames: Frame<LessonState<View>>[] = []
  let now: LessonState<View> = { shown: 0, draft: '', sending: false, thinking: false, step: 0, view: first }
  const show = (change: Partial<LessonState<View>>, hold: number) => {
    now = { ...now, ...change }
    frames.push({ state: now, hold })
  }
  lines.forEach((line, index) => {
    if (line.from === 'student') {
      const before = now
      frames.push(...typeText(line.text, (draft) => ({ ...before, draft })))
      show({ draft: line.text }, 380)
      show({ sending: true }, 150)
      show({ sending: false, draft: '', shown: index + 1 }, 550)
      show({ thinking: true }, 1000)
      return
    }
    if (lines[index - 1]?.from === 'tutor') show({ thinking: true }, 800)
    show(
      { thinking: false, shown: index + 1, step: line.step ?? now.step, view: line.view ?? now.view },
      toWords(line.parts).length * (WORD_MS + 95) + (line.pause ?? 0)
    )
    for (const { view, hold } of line.then ?? []) show({ view }, hold)
  })
  return frames
}
