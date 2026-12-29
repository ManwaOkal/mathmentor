/** The parts of a chat lesson that go beyond text. The backend checks them all. */

export interface LessonPlan {
  steps: string[]
  /** Whether the teacher wrote the steps, or MathMentor drafted them */
  author: 'teacher' | 'mathmentor'
}

export interface LessonGraph {
  fn: string
  from: number
  to: number
  shade?: [number, number]
  strips?: number
  show_total?: boolean
  /** What the curve stands for, and up to two more curves on the same axes */
  label?: string
  also?: { fn: string; label?: string }[]
  /** A point that rides along the curve, showing the sign of its slope */
  move?: 'slope'
}

/** Pictures that are not graphs of functions. */
export type LessonDiagram =
  | { type: 'flow'; boxes: string[] }
  | { type: 'bars'; labels: string[]; values: number[]; title?: string }
  | { type: 'line'; from: number; to: number; marks?: { at: number; label?: string }[]; shade?: [number, number] }
  | {
      type: 'shape'
      points: Record<string, [number, number]>
      sides?: { ends: [string, string]; label?: string }[]
      right_angle?: string
      circle?: { center: string; radius: number }
    }
  | { type: 'solid'; fn: string; from: number; to: number; disks?: number; show_total?: boolean }

export interface LessonExtras {
  /** Index of the plan step the student is on; equals the number of steps once all are done */
  lesson_step?: number | null
  graph?: LessonGraph | null
  diagram?: LessonDiagram | null
  choices?: string[] | null
}

export const MAX_PLAN_STEPS = 6

/** Turns a text box with one step per line into plan steps. */
export const toPlanSteps = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
