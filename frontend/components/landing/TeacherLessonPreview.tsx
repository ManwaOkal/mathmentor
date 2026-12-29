'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Brain, Check, FileText, RotateCcw, Send } from 'lucide-react'
import AreaGraph, { STRIP_COUNTS, type GraphState } from './AreaGraph'
import { AppBar, Caret, Evaluated, Frac, Integral, Maths, pressable, Sup, TEACHER, V } from './demoUi'
import GraphExplorer from './GraphExplorer'
import { typeText, useDemoPlayer, type Frame } from './useDemoPlayer'

/**
 * The lesson in the student demo: a curious student works through a calculus
 * lesson that the teacher prepared.
 *
 * The student types each question, MathMentor answers a word at a time, and
 * the graph keeps up with the conversation. The visitor can press Send to move
 * things along, open the graph and play with it, answer the last question, and
 * then ask some of their own.
 */

const PLAN = ['Estimate with strips', 'Make the strips thinner', 'Integrate to get it exactly', 'Explain why it works']

const STUCK = 'I’m stuck'
const ANSWERS = ['4', '8/3', '8', STUCK]
const CORRECT_ANSWER = '8/3'
const FEEDBACK: Record<string, string> = {
  '4': 'That is the height at x = 2. Put 2 into x³/3 instead.',
  '8/3': 'Yes! 2³ ÷ 3 = 8/3. You found it and you know why it works.',
  '8': 'So close. That is 2³, now divide it by 3.',
  [STUCK]: 'No problem. Put 2 into x³/3, then put 0 in, and take one from the other.',
}

const X_SQUARED = (
  <>
    <V>x</V>
    <Sup>2</Sup>
  </>
)
const X_CUBED_OVER_3 = <Frac top={<><V>x</V><Sup>3</Sup></>} bottom="3" />

// Tutor text is a list of words and formulas, revealed one after another
type Message = { from: 'student'; text: string } | { from: 'tutor'; parts: React.ReactNode[] }

const MESSAGES: Message[] = [
  {
    from: 'tutor',
    parts: [
      `Hi Millicent! ${TEACHER} prepared this lesson for you. We start with the area under`,
      <Maths key="y"><V>y</V> = {X_SQUARED}</Maths>,
      'from 0 to 3. Three strips give about 14.',
    ],
  },
  { from: 'student', text: 'The strips poke out above the curve. Isn’t 14 too big?' },
  { from: 'tutor', parts: ['Sharp eye, it is! Next in your teacher’s plan: watch the total as the strips get thinner.'] },
  { from: 'student', text: 'It’s heading for 9! How do we land on it exactly?' },
  {
    from: 'tutor',
    parts: [
      'That is step 3 of the plan. We integrate:',
      <Maths key="integral">
        <Integral from="0" to="3" /> {X_SQUARED} <V>dx</V> = <Evaluated from="0" to="3">{X_CUBED_OVER_3}</Evaluated> = 9
      </Maths>,
    ],
  },
  { from: 'student', text: 'Wait, why does an area come from an antiderivative?' },
  {
    from: 'tutor',
    parts: [
      `${TEACHER} hoped you’d ask! Nudge the right edge by`,
      <Maths key="dx"><V>dx</V>.</Maths>,
      'The area grows by a sliver',
      <Maths key="h">{X_SQUARED}</Maths>,
      'tall, so its rate of change is',
      <Maths key="r">{X_SQUARED}.</Maths>,
      'The function with that derivative is',
      <Maths key="a">{X_CUBED_OVER_3}.</Maths>,
    ],
  },
  {
    from: 'tutor',
    parts: ['Your turn. What is the area from 0 to 2?'],
  },
]
const QUESTION = MESSAGES.length - 1

// What the visitor can ask once they have solved it
const FOLLOW_UPS: { ask: string; reply: React.ReactNode[]; graph: GraphState }[] = [
  {
    ask: 'What if the curve goes below the axis?',
    reply: [
      'Then that part counts as negative. Look at',
      <Maths key="sin"><V>y</V> = sin <V>x</V>.</Maths>,
      'The hill adds 2 and the dip takes away 2, so the integral over a full wave is 0.',
    ],
    graph: { mode: 'wave' },
  },
  {
    ask: 'Where would I ever use this?',
    reply: ['Anywhere something builds up. Say this curve is the speed of your bus. The area under it is how far you have traveled. Same idea, same integral!'],
    graph: { mode: 'speed' },
  },
  {
    ask: 'Is there a curve this can’t do?',
    reply: [
      'Lovely question, yes! This bell curve,',
      <Maths key="bell"><V>e</V><Sup>−<V>x</V>²</Sup>,</Maths>,
      'has no simple antiderivative. So we go back to where you started: lots of thin strips.',
    ],
    graph: { mode: 'bell' },
  },
]
const REPLY_MS = 1100

const WORD_MS = 48

/** Splits text into words so each can fade in on its own. */
const toWords = (parts: React.ReactNode[]) =>
  parts.flatMap((part) => (typeof part === 'string' ? part.split(' ') : [part]))

const readingTime = (index: number) => {
  const message = MESSAGES[index]
  return message.from === 'tutor' ? toWords(message.parts).length * (WORD_MS + 95) : 0
}

interface LessonState {
  shown: number
  draft: string
  sending: boolean
  thinking: boolean
  step: number
  graph: GraphState
}

const FRAMES: Frame<LessonState>[] = (() => {
  const frames: Frame<LessonState>[] = []
  let now: LessonState = {
    shown: 1,
    draft: '',
    sending: false,
    thinking: false,
    step: 0,
    graph: { mode: 'strips', strips: STRIP_COUNTS[0] },
  }
  const show = (change: Partial<LessonState>, hold: number) => {
    now = { ...now, ...change }
    frames.push({ state: now, hold })
  }
  const studentAsks = (index: number) => {
    const { text } = MESSAGES[index] as { text: string }
    const before = now
    frames.push(...typeText(text, (draft) => ({ ...before, draft })))
    show({ draft: text }, 380)
    show({ sending: true }, 150)
    show({ sending: false, draft: '', shown: index + 1 }, 550)
    show({ thinking: true }, 1000)
  }
  const tutorSays = (index: number, change: Partial<LessonState> = {}) =>
    show({ ...change, thinking: false, shown: index + 1 }, readingTime(index))

  show({}, readingTime(0))
  studentAsks(1)
  tutorSays(2, { step: 1 })
  for (const strips of STRIP_COUNTS.slice(1)) show({ graph: { mode: 'strips', strips } }, 850)
  studentAsks(3)
  tutorSays(4, { step: 2, graph: { mode: 'area' } })
  show({}, 1300)
  studentAsks(5)
  tutorSays(6, { step: 3, graph: { mode: 'sliver' } })
  show({}, 1200)
  show({ thinking: true }, 800)
  tutorSays(QUESTION, { graph: { mode: 'ask' } })
  return frames
})()

function TutorAvatar() {
  return (
    <span className="mt-px flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 sm:h-6 sm:w-6">
      <Brain className="h-3 w-3 text-white sm:h-3.5 sm:w-3.5" aria-hidden="true" />
    </span>
  )
}

function Thinking() {
  return (
    <div className="demo-rise flex items-center gap-1.5 sm:gap-2.5">
      <TutorAvatar />
      <span className="flex gap-1" aria-hidden="true">
        {[0, 160, 320].map((delay) => (
          <span key={delay} className="demo-dot h-1.5 w-1.5 rounded-full bg-slate-400" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </span>
    </div>
  )
}

function StudentMessage({ text }: { text: string }) {
  return (
    <div className="demo-send flex justify-end">
      <span className="max-w-[88%] rounded-2xl rounded-br-md bg-blue-600 px-2.5 py-1.5 text-white sm:px-3 sm:py-2">{text}</span>
    </div>
  )
}

/** The tutor's words arrive one after another. */
function TutorMessage({ parts, children }: { parts: React.ReactNode[]; children?: React.ReactNode }) {
  return (
    <div className="flex gap-1.5 text-slate-800 sm:gap-2.5">
      <TutorAvatar />
      <div className="min-w-0 flex-1">
        {toWords(parts).map((word, n) => (
          <Fragment key={n}>
            <span className="demo-word" style={{ animationDelay: `${n * WORD_MS}ms` }}>
              {word}
            </span>{' '}
          </Fragment>
        ))}
        {children}
      </div>
    </div>
  )
}

export default function TeacherLessonPreview({ onHome, onResults }: { onHome: () => void; onResults: () => void }) {
  const [exploring, setExploring] = useState(false)
  const { ref, state, done, run, replay, skipTo } = useDemoPlayer(FRAMES, { paused: exploring })
  const [answer, setAnswer] = useState<string | null>(null)
  // The visitor's own questions, in the order they asked them, and how many have a reply
  const [asked, setAsked] = useState<number[]>([])
  const [replied, setReplied] = useState(0)
  const [offering, setOffering] = useState(false)
  const chatRef = useRef<HTMLDivElement>(null)

  const solved = answer === CORRECT_ANSWER
  const step = solved ? PLAN.length : state.step
  const waiting = replied < asked.length
  const graph = replied > 0 ? FOLLOW_UPS[asked[replied - 1]].graph : state.graph

  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setReplied(asked.length), REPLY_MS)
    return () => clearTimeout(timer)
  }, [waiting, asked.length])

  // Offer more questions once there has been time to read what came before
  useEffect(() => {
    setOffering(false)
    if (!solved || waiting || replied === FOLLOW_UPS.length) return
    const words = replied > 0 ? toWords(FOLLOW_UPS[asked[replied - 1]].reply).length : 0
    const timer = setTimeout(() => setOffering(true), 1800 + words * 100)
    return () => clearTimeout(timer)
  }, [solved, waiting, replied, asked])

  // Follow the conversation. This scrolls the chat only, never the page.
  useEffect(() => {
    const chat = chatRef.current
    chat?.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' })
  }, [state.shown, state.thinking, answer, asked.length, replied, offering])

  // Sends the question being typed, or starts typing the next one
  const send = () => skipTo((next) => (state.draft ? next.sending : next.draft !== ''))

  const startAgain = () => {
    setAnswer(null)
    setAsked([])
    setReplied(0)
    replay()
  }

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Example lesson: a student asks MathMentor why integration gives the area under a curve"
      className="relative flex h-full flex-col bg-white text-left"
    >
      <AppBar title="Area Under a Curve" badge={`Prepared by ${TEACHER}`} onHome={onHome} />

      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        {/* The teacher's plan and the graph being discussed: above the chat on a phone, beside it on a laptop */}
        <div className="flex flex-shrink-0 flex-col gap-2 border-b border-slate-200 bg-slate-50 sm:w-[36%] sm:border-b-0 sm:border-r">
          <div className="flex items-center gap-1.5 bg-slate-900 px-2 py-1.5 text-[11px] font-semibold leading-tight text-white sm:px-3 sm:text-[11px]">
            <FileText className="hidden h-3 w-3 flex-shrink-0 sm:block" aria-hidden="true" />
            Your teacher’s lesson plan
            <span className="ml-auto font-normal text-slate-300 sm:hidden">{solved ? 'All done' : `Step ${step + 1} of ${PLAN.length}`}</span>
          </div>
          <div className="px-3 sm:hidden">
            <div aria-hidden="true" className="flex gap-1">
              {PLAN.map((label, index) => (
                <span
                  key={label}
                  className={`h-1 flex-1 rounded-full transition-colors duration-500 ${index < step ? 'bg-green-600' : index === step ? 'bg-blue-600' : 'bg-slate-200'}`}
                />
              ))}
            </div>
            <div className="mt-1.5 text-[12px] font-medium leading-tight text-slate-900">{PLAN[step] ?? 'You finished the plan'}</div>
          </div>
          <ol className="hidden space-y-0.5 px-2 sm:block">
            {PLAN.map((label, index) => (
              <li
                key={label}
                aria-current={index === step ? 'step' : undefined}
                className={`flex items-center gap-1.5 rounded-md px-1 py-[3px] text-[13px] sm:text-[11px] leading-tight transition-colors duration-500 ${
                  index === step ? 'bg-blue-100/70 text-slate-900' : 'text-slate-600'
                }`}
              >
                <span
                  className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full text-[11px] sm:text-[9px] font-semibold transition-colors duration-500 ${
                    index < step
                      ? 'bg-green-600 text-white'
                      : index === step
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {index < step ? <Check className="h-2.5 w-2.5" strokeWidth={3} aria-label="Done" /> : index + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
          <AreaGraph graph={graph} solved={solved} onExplore={() => setExploring(true)} />
        </div>

        {/* The conversation */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            ref={chatRef}
            className="scrollbar-hide min-h-0 flex-1 space-y-2.5 overflow-y-auto px-2.5 py-2.5 text-[13px] leading-[1.5] sm:space-y-3.5 sm:px-4 sm:py-3.5 sm:text-[13px]"
          >
            {MESSAGES.slice(0, state.shown).map((message, index) =>
              message.from === 'student' ? (
                <StudentMessage key={`${run}-${index}`} text={message.text} />
              ) : (
                <TutorMessage key={`${run}-${index}`} parts={message.parts}>
                  {index === QUESTION && (
                    <div className="demo-rise mt-1.5 sm:mt-2" style={{ animationDelay: '450ms' }}>
                      <div className="flex flex-wrap gap-1.5 sm:gap-2">
                        {ANSWERS.map((option) => {
                          const chosen = answer === option
                          return (
                            <button
                              key={option}
                              type="button"
                              onClick={() => setAnswer(option)}
                              disabled={solved}
                              aria-pressed={chosen}
                              className={`min-w-[42px] rounded-lg border px-2.5 py-2 font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 sm:min-w-[48px] sm:rounded-lg sm:py-1.5 ${
                                chosen && solved
                                  ? 'border-green-600 bg-green-600 text-white'
                                  : chosen
                                    ? 'border-amber-500 bg-amber-50 text-amber-900'
                                    : solved
                                      ? 'border-slate-200 text-slate-400'
                                      : 'border-slate-300 text-slate-900 hover:border-blue-500 hover:bg-blue-50'
                              }`}
                            >
                              {option}
                            </button>
                          )
                        })}
                      </div>
                      <p aria-live="polite" className="mt-1.5 min-h-[3em] text-slate-600">
                        {answer ? FEEDBACK[answer] : 'Pick an answer'}
                      </p>
                    </div>
                  )}
                </TutorMessage>
              )
            )}
            {state.thinking && <Thinking />}

            {asked.map((question, n) => (
              <Fragment key={question}>
                <StudentMessage text={FOLLOW_UPS[question].ask} />
                {n < replied && <TutorMessage parts={FOLLOW_UPS[question].reply} />}
              </Fragment>
            ))}
            {waiting && <Thinking />}

            {offering && (
              <div className="demo-rise flex flex-col items-end gap-1 sm:gap-1.5">
                <span className="text-[12px] text-slate-500 sm:text-[11px]">{asked.length ? 'Ask another' : 'Now you ask'}</span>
                {FOLLOW_UPS.map(
                  ({ ask }, question) =>
                    !asked.includes(question) && (
                      <button
                        key={ask}
                        type="button"
                        onClick={() => setAsked([...asked, question])}
                        className={`${pressable} flex items-center gap-1 rounded-2xl rounded-br-md border border-blue-300 bg-blue-50 px-2.5 py-1.5 text-left text-blue-900 hover:border-blue-500 hover:bg-blue-100 sm:px-3 sm:py-1.5`}
                      >
                        {ask}
                        <ArrowUpRight className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
                      </button>
                    )
                )}
              </div>
            )}
          </div>

          {/* The student's message box */}
          <div className="flex flex-shrink-0 items-center gap-2 border-t border-slate-200 p-2 sm:p-2.5">
            {done ? (
              <div className="mx-auto flex items-center gap-1 text-[13px] font-medium sm:gap-2 sm:text-xs sm:leading-[22px]">
                <button
                  type="button"
                  onClick={startAgain}
                  className={`${pressable} flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:py-1`}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Replay<span className="hidden sm:inline"> the lesson</span>
                </button>
                {solved && (
                  <button
                    type="button"
                    onClick={onResults}
                    className={`${pressable} demo-rise whitespace-nowrap rounded-md bg-slate-900 px-3 py-2 text-white hover:bg-slate-700 sm:py-1`}
                  >
                    See results
                  </button>
                )}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={send}
                  aria-label="Ask the next question"
                  className={`${pressable} flex h-9 min-w-0 flex-1 items-center justify-end overflow-hidden rounded-lg border px-3 text-left text-[13px] sm:h-[30px] sm:rounded-lg sm:px-3 sm:text-xs ${
                    state.draft ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-300'
                  }`}
                >
                  {/* Sits left while short, and keeps the caret in view once long */}
                  <span className="min-w-full flex-shrink-0 whitespace-pre">
                    {state.draft ? (
                      <span className="text-slate-900">{state.draft}<Caret /></span>
                    ) : (
                      <span className="text-slate-400">Ask a math question...</span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={send}
                  aria-label="Send"
                  className={`${pressable} flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-white duration-150 sm:h-[30px] sm:w-[30px] sm:rounded-lg ${
                    state.draft ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-300 hover:bg-slate-400'
                  } ${state.sending ? 'scale-90 bg-blue-800' : ''}`}
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {exploring && (
        <div className="demo-rise absolute inset-0 z-20">
          <GraphExplorer onClose={() => setExploring(false)} />
        </div>
      )}
    </div>
  )
}
