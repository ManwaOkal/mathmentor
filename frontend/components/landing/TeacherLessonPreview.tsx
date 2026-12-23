'use client'

import { useEffect, useRef, useState } from 'react'
import { Brain, CheckCircle2, FileText, Home } from 'lucide-react'

/**
 * Lesson preview for the landing and For Students pages: a short student
 * chat that shows the lesson comes from the teacher's own plan and notes.
 *
 * The greeting and game plan are visible straight away. The rest of the
 * conversation then plays once, and the visitor can answer the last question.
 * Every message keeps its space from the start, so the page never jumps.
 */

const GAME_PLAN = [
  <>Find the midpoint of each class</>,
  <>
    Multiply each midpoint by its frequency (<Maths>fx</Maths>)
  </>,
  <>
    Divide <Maths>Σfx</Maths> by <Maths>Σf</Maths> to get the mean
  </>,
  <>Explain why this mean is an estimate</>,
]

const MARKS = ['10–20', '20–30', '30–40']
const FREQUENCIES = [4, 10, 6]
const ANSWERS = [10, 15, 20]
const CORRECT_ANSWER = 15

// Stages: 0 greeting and plan, 1 student reply, 2 typing, 3 tutor reply
const LAST_STAGE = 3
const STAGE_DELAYS_MS = [1800, 700, 1200]

function Maths({ children }: { children: React.ReactNode }) {
  return <span className="font-serif italic text-[1.05em] pr-[0.1em]">{children}</span>
}

function TutorAvatar() {
  return (
    <div className="hidden sm:flex w-8 h-8 mt-1 flex-shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 items-center justify-center shadow-md ring-2 ring-blue-100">
      <Brain className="w-4 h-4 text-white" aria-hidden="true" />
    </div>
  )
}

export default function TeacherLessonPreview() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [started, setStarted] = useState(false)
  const [stage, setStage] = useState(0)
  const [answer, setAnswer] = useState<number | null>(null)

  const solved = answer === CORRECT_ANSWER

  // Start when the preview scrolls into view. Skip the playback entirely for
  // visitors who ask for reduced motion.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStage(LAST_STAGE)
      return
    }
    const root = rootRef.current
    if (!root || !('IntersectionObserver' in window)) {
      setStarted(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true)
          observer.disconnect()
        }
      },
      { threshold: 0.3 }
    )
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!started || stage >= LAST_STAGE) return
    const timer = setTimeout(() => setStage((s) => s + 1), STAGE_DELAYS_MS[stage])
    return () => clearTimeout(timer)
  }, [started, stage])

  const reveal = (visible: boolean) =>
    `transition-all duration-500 ease-out motion-reduce:transition-none ${
      visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
    }`

  // Index of the plan step the chat is on, or -1 before it starts
  const currentStep = stage < LAST_STAGE ? -1 : solved ? 1 : 0

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label="Example lesson: MathMentor teaching from a teacher's plan"
      className="bg-gradient-to-b from-white to-slate-50 text-left"
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 bg-white">
        <Home className="w-4 h-4 flex-shrink-0 text-slate-500" aria-hidden="true" />
        <div className="flex-1 min-w-0 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900">Mean of Grouped Data</span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
            Planned by your teacher
          </span>
        </div>
      </div>

      <div className="px-3 sm:px-5 py-4 sm:py-5 space-y-4">
        {/* Greeting and the teacher's game plan */}
        <div className="flex items-start gap-3">
          <TutorAvatar />
          <div className="flex-1 min-w-0 sm:mr-8">
            <div className="mb-1 ml-1 text-xs font-semibold text-slate-600">MathMentor</div>
            <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-4 shadow-md">
              <p className="text-sm leading-relaxed text-slate-700">
                Hi Millicent! <strong className="font-semibold text-slate-900">Your teacher has planned this lesson</strong>{' '}
                on the mean of grouped data, and this is our game plan:
              </p>
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-300">
                <div className="flex items-center gap-2 bg-slate-900 px-3 py-2 text-white">
                  <FileText className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                  <span className="text-xs sm:text-[13px] font-semibold">Your teacher&apos;s lesson plan</span>
                </div>
                <ol className="p-1.5">
                  {GAME_PLAN.map((step, index) => {
                    const done = index < currentStep
                    const active = index === currentStep
                    return (
                      <li
                        key={index}
                        aria-current={active ? 'step' : undefined}
                        className={`flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-[13px] leading-5 transition-colors duration-500 ${
                          active ? 'bg-blue-50 text-slate-900' : 'text-slate-700'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-green-600" aria-label="Done" />
                        ) : (
                          <span
                            className={`flex w-5 h-5 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors duration-500 ${
                              active ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {index + 1}
                          </span>
                        )}
                        <span>{step}</span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* Student reply */}
        <div className={`flex items-start justify-end gap-3 ${reveal(stage >= 1)}`}>
          <div className="rounded-2xl rounded-tr-sm bg-gradient-to-br from-blue-600 to-blue-700 px-4 py-2.5 shadow-md shadow-blue-500/20">
            <p className="text-sm text-white">I am ready</p>
          </div>
          <div className="hidden sm:flex w-8 h-8 mt-1 flex-shrink-0 rounded-full bg-gradient-to-br from-slate-600 to-slate-700 items-center justify-center shadow-md ring-2 ring-slate-100">
            <span className="text-xs font-semibold text-white">M</span>
          </div>
        </div>

        {/* First step, taught from the teacher's notes */}
        <div className={`flex items-start gap-3 ${reveal(stage >= 2)}`}>
          <TutorAvatar />
          <div className="grid flex-1 min-w-0 sm:mr-8">
            <div
              aria-hidden="true"
              className={`[grid-area:1/1] self-start justify-self-start flex gap-1.5 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3.5 shadow-md transition-opacity duration-200 ${
                stage === 2 ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce motion-reduce:animate-none"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>

            <div
              className={`[grid-area:1/1] rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-4 shadow-md ${
                stage >= LAST_STAGE ? '' : 'invisible'
              } ${reveal(stage >= LAST_STAGE)}`}
            >
              <p className="text-sm leading-relaxed text-slate-700">
                Great! We start with <strong className="font-semibold text-slate-900">step 1</strong>, using this table
                from your teacher&apos;s notes. Which midpoint is missing?
              </p>
              <table className="mt-3 w-full table-fixed border-collapse text-center text-[13px] text-slate-700">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <th scope="row" className="w-[34%] py-1.5 text-left font-medium">Marks</th>
                    {MARKS.map((range) => (
                      <td key={range} className="py-1.5">{range}</td>
                    ))}
                  </tr>
                  <tr className="border-b border-slate-200">
                    <th scope="row" className="py-1.5 text-left font-medium">
                      Students (<Maths>f</Maths>)
                    </th>
                    {FREQUENCIES.map((frequency) => (
                      <td key={frequency} className="py-1.5">{frequency}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className="py-1.5 text-left font-medium">
                      Midpoint (<Maths>x</Maths>)
                    </th>
                    <td className={`py-1.5 font-semibold ${solved ? 'text-green-700' : 'text-blue-700'}`}>
                      {solved ? CORRECT_ANSWER : '?'}
                    </td>
                    <td className="py-1.5">25</td>
                    <td className="py-1.5">35</td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="flex gap-2">
                  {ANSWERS.map((option) => {
                    const chosen = answer === option
                    const right = option === CORRECT_ANSWER
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setAnswer(option)}
                        disabled={solved}
                        aria-pressed={chosen}
                        className={`min-w-[48px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
                          chosen && right
                            ? 'border-green-600 bg-green-600 text-white'
                            : chosen
                              ? 'border-amber-500 bg-amber-50 text-amber-900'
                              : solved
                                ? 'border-slate-200 bg-white text-slate-400'
                                : 'border-slate-300 bg-white text-slate-900 hover:border-blue-500 hover:bg-blue-50'
                        }`}
                      >
                        {option}
                      </button>
                    )
                  })}
                </div>
                <p
                  aria-live="polite"
                  className="min-h-[40px] flex-1 basis-[180px] flex items-center text-[13px] leading-5 text-slate-600"
                >
                  {answer === null
                    ? 'Pick an answer'
                    : solved
                      ? 'Yes, (10 + 20) ÷ 2 = 15. On to step 2 of your teacher’s plan.'
                      : 'Almost. Add 10 and 20, then divide by 2.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
