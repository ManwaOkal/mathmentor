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
}

export interface LessonExtras {
  /** Index of the plan step the student is on; equals the number of steps once all are done */
  lesson_step?: number | null
  graph?: LessonGraph | null
  choices?: string[] | null
}

export const MAX_PLAN_STEPS = 6

/** Turns a text box with one step per line into plan steps. */
export const toPlanSteps = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
