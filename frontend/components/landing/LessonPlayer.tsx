'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Brain, Check, FileText, Maximize2, RotateCcw, Send } from 'lucide-react'
import { AppBar, Caret, pressable, TEACHER } from './demoUi'
import { playLesson, toWords, WORD_MS, type Lesson } from './lessons/lesson'
import { useDemoPlayer } from './useDemoPlayer'

/**
 * Plays a lesson that a teacher prepared, with a curious student.
 *
 * The student types each question, MathMentor answers a word at a time, and
 * the picture keeps up with the conversation. The visitor can press Send to
 * move things along, open the picture and play with it, answer the last
 * question, and then ask some of their own.
 */

const REPLY_MS = 1100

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

interface LessonPlayerProps<View> {
  lesson: Lesson<View>
  onHome: () => void
  onResults: () => void
}

/** The picture a lesson opens on. */
function firstView<View>(lines: Lesson<View>['lines']): View {
  const [first] = lines
  if (first.from !== 'tutor' || !first.view) throw new Error('A lesson starts with the tutor and a picture')
  return first.view
}

export default function LessonPlayer<View>({ lesson, onHome, onResults }: LessonPlayerProps<View>) {
  const { plan, lines, answers, followUps, Picture, Explorer } = lesson
  const question = lines.length - 1
  const frames = useMemo(() => playLesson(lines, firstView(lines)), [lines])
  const [exploring, setExploring] = useState(false)
  const { ref, state, done, run, replay, skipTo } = useDemoPlayer(frames, { paused: exploring })
  const [answer, setAnswer] = useState<string | null>(null)
  // The visitor's own questions, in the order they asked them, and how many have a reply
  const [asked, setAsked] = useState<number[]>([])
  const [replied, setReplied] = useState(0)
  const [offering, setOffering] = useState(false)
  const chatRef = useRef<HTMLDivElement>(null)

  const chosenAnswer = answers.find(({ text }) => text === answer)
  const solved = !!chosenAnswer?.correct
  const step = solved ? plan.length : state.step
  const waiting = replied < asked.length
  const view = replied > 0 ? followUps[asked[replied - 1]].view : state.view
  const [caption, result] = lesson.caption(view, solved)

  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setReplied(asked.length), REPLY_MS)
    return () => clearTimeout(timer)
  }, [waiting, asked.length])

  // Offer more questions once there has been time to read what came before
  useEffect(() => {
    setOffering(false)
    if (!solved || waiting || replied === followUps.length) return
    const words = replied > 0 ? toWords(followUps[asked[replied - 1]].reply).length : 0
    const timer = setTimeout(() => setOffering(true), 1800 + words * 100)
    return () => clearTimeout(timer)
  }, [solved, waiting, replied, asked, followUps])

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
      aria-label={`Example lesson: ${lesson.about}`}
      className="relative flex h-full flex-col bg-white text-left"
    >
      <AppBar title={lesson.title} badge={`Prepared by ${TEACHER}`} onHome={onHome} />

      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        {/* The teacher's plan and the graph being discussed: above the chat on a phone, beside it on a laptop */}
        <div className="flex flex-shrink-0 flex-col gap-2 border-b border-slate-200 bg-slate-50 sm:w-[42%] sm:border-b-0 sm:border-r">
          <div className="flex items-center gap-1.5 bg-slate-900 px-2 py-1.5 text-[11px] font-semibold leading-tight text-white sm:px-3 sm:text-[11px]">
            <FileText className="hidden h-3 w-3 flex-shrink-0 sm:block" aria-hidden="true" />
            Your teacher’s lesson plan
            <span className="ml-auto font-normal text-slate-300 sm:hidden">{solved ? 'All done' : `Step ${step + 1} of ${plan.length}`}</span>
          </div>
          <div className="px-3 sm:hidden">
            <div aria-hidden="true" className="flex gap-1">
              {plan.map((label, index) => (
                <span
                  key={label}
                  className={`h-1 flex-1 rounded-full transition-colors duration-500 ${index < step ? 'bg-green-600' : index === step ? 'bg-blue-600' : 'bg-slate-200'}`}
                />
              ))}
            </div>
            <div className="mt-1.5 text-[12px] font-medium leading-tight text-slate-900">{plan[step] ?? 'You finished the plan'}</div>
          </div>
          <ol className="hidden space-y-0.5 px-2 sm:block">
            {plan.map((label, index) => (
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
          <button
            type="button"
            onClick={() => setExploring(true)}
            aria-label="Explore the picture"
            className={`${pressable} group mx-2 mb-2 flex flex-none flex-col text-left active:scale-[0.99] sm:min-h-0 sm:flex-1`}
          >
            <span className="demo-night relative block h-[136px] w-full overflow-hidden rounded-lg sm:h-auto sm:min-h-0 sm:flex-1">
              {/* Rests while the explorer covers it */}
              {!exploring && <Picture view={view} solved={solved} />}
              <span className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded-md bg-white/15 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-sm transition-colors group-hover:bg-white/30">
                <Maximize2 className="h-2.5 w-2.5" aria-hidden="true" />
                Explore
              </span>
            </span>
            <span className="mt-1.5 flex min-h-[1.5em] w-full items-baseline justify-between gap-2 whitespace-nowrap px-0.5 text-[12px] text-slate-600 sm:text-[11px]">
              <span>{caption}</span>
              <span className="font-semibold tabular-nums text-slate-900">{result}</span>
            </span>
          </button>
        </div>

        {/* The conversation */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            ref={chatRef}
            className="scrollbar-hide min-h-0 flex-1 space-y-2.5 overflow-y-auto px-2.5 py-2.5 text-[13px] leading-[1.5] sm:space-y-3.5 sm:px-4 sm:py-3.5 sm:text-[13px]"
          >
            {lines.slice(0, state.shown).map((message, index) =>
              message.from === 'student' ? (
                <StudentMessage key={`${run}-${index}`} text={message.text} />
              ) : (
                <TutorMessage key={`${run}-${index}`} parts={message.parts}>
                  {index === question && (
                    <div className="demo-rise mt-1.5 sm:mt-2" style={{ animationDelay: '450ms' }}>
                      <div className="flex flex-wrap gap-1.5 sm:gap-2">
                        {answers.map(({ text: option }) => {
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
                        {chosenAnswer?.feedback ?? 'Pick an answer'}
                      </p>
                    </div>
                  )}
                </TutorMessage>
              )
            )}
            {state.thinking && <Thinking />}

            {asked.map((question, n) => (
              <Fragment key={question}>
                <StudentMessage text={followUps[question].ask} />
                {n < replied && <TutorMessage parts={followUps[question].reply} />}
              </Fragment>
            ))}
            {waiting && <Thinking />}

            {offering && (
              <div className="demo-rise flex flex-col items-end gap-1 sm:gap-1.5">
                <span className="text-[12px] text-slate-500 sm:text-[11px]">{asked.length ? 'Ask another' : 'Now you ask'}</span>
                {followUps.map(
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
          <Explorer onClose={() => setExploring(false)} />
        </div>
      )}
    </div>
  )
}
