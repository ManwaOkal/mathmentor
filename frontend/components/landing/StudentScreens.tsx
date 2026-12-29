'use client'

import { BookOpen, CheckCircle2, ChevronRight, Clock, PlusCircle, Users } from 'lucide-react'
import { AppBar, Caret, CLASS_NAME, JOIN_CODE, Maths, Screen, Sup, V } from './demoUi'
import { typeText, useDemoPlayer, type Frame } from './useDemoPlayer'

/** The For Students demos around the lesson itself. Names and scores are made up. */

const STUDENT = 'Millicent'
const card = 'rounded-md border border-slate-200 bg-white shadow-sm sm:rounded-lg'

/* ---------- 1. Join a classroom ---------- */

interface JoinState {
  code: string
  pressed: boolean
  joined: boolean
}

const JOIN_FRAMES: Frame<JoinState>[] = [
  { state: { code: '', pressed: false, joined: false }, hold: 900 },
  // Codes are read off a board, so they are typed more slowly than sentences
  ...typeText(JOIN_CODE, (code) => ({ code, pressed: false, joined: false })).map((frame) => ({ ...frame, hold: frame.hold + 130 })),
  { state: { code: JOIN_CODE, pressed: false, joined: false }, hold: 450 },
  { state: { code: JOIN_CODE, pressed: true, joined: false }, hold: 170 },
  { state: { code: JOIN_CODE, pressed: false, joined: false }, hold: 350 },
  { state: { code: JOIN_CODE, pressed: false, joined: true }, hold: 0 },
]

export function JoinClassroomScreen() {
  const { ref, state } = useDemoPlayer(JOIN_FRAMES)
  const ready = state.code === JOIN_CODE
  return (
    <div ref={ref} className="h-full">
      <Screen label="A student types the join code from their teacher and joins the calculus classroom">
        <AppBar user={STUDENT} />
        <div className="flex min-h-0 flex-1 items-center justify-center p-3">
          <div className={`${card} flex w-[210px] flex-col items-center gap-2 p-3 text-center shadow-md sm:w-[290px] sm:gap-3 sm:p-5`}>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-300 sm:h-11 sm:w-11 ${
                state.joined ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {state.joined ? <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" /> : <Users className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
            </span>
            <div>
              <div className="text-xs font-bold text-slate-900 sm:text-[15px]">{state.joined ? 'You’re in!' : 'Join a Classroom'}</div>
              <div className="text-[10px] sm:text-xs">{state.joined ? CLASS_NAME : 'Enter the join code from your teacher'}</div>
            </div>
            <div
              className={`flex h-8 w-full items-center justify-center rounded-md border-2 font-mono text-sm tracking-[0.25em] transition-colors duration-300 sm:h-11 sm:text-lg ${
                state.joined ? 'border-green-500 bg-green-50' : 'border-blue-400 bg-white'
              }`}
            >
              {state.code ? <span className="text-slate-900">{state.code}</span> : <span className="text-slate-300">ABC123</span>}
              {!ready && state.code && <Caret />}
            </div>
            <span
              className={`w-full rounded-md py-1.5 text-[11px] font-medium text-white transition-all duration-200 sm:py-2.5 sm:text-xs ${
                state.joined ? 'bg-green-600' : ready ? 'bg-slate-900' : 'bg-slate-400'
              } ${state.pressed ? 'scale-[0.97]' : ''}`}
            >
              {state.joined ? 'Go to classroom' : 'Join Classroom'}
            </span>
          </div>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- 2. View classes ---------- */

const CLASSES = [
  { name: CLASS_NAME, about: 'From strips under a curve to the exact area, and why it works.', joined: 'Joined today' },
  { name: 'Calculus: Rates of Change', about: 'Gradients, derivatives and the chain rule.', joined: 'Joined last week' },
]

export function MyClassesScreen() {
  return (
    <Screen label="A student's two calculus classrooms, ready to open">
      <AppBar user={STUDENT} />
      <div className="space-y-2 px-4 py-3 sm:space-y-3 sm:px-12 sm:py-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-slate-900 sm:text-lg">My Classrooms</div>
            <div className="text-[10px] sm:text-xs">Select a classroom to start learning</div>
          </div>
          <span className="flex items-center gap-1 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-[10px] font-medium text-white sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-[11px]">
            <PlusCircle className="h-3 w-3" aria-hidden="true" />
            Join Classroom
          </span>
        </div>
        {CLASSES.map((room) => (
          <div key={room.name} className={`${card} flex items-center gap-2.5 p-2.5 sm:gap-3 sm:p-3.5`}>
            <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded bg-slate-900 text-white sm:h-9 sm:w-9 sm:rounded-md">
              <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-semibold text-slate-900 sm:text-[13px]">{room.name}</div>
              <div className="truncate text-[10px] sm:text-[11px]">{room.about}</div>
              <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500">
                <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                {room.joined}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 flex-shrink-0 text-slate-500" aria-hidden="true" />
          </div>
        ))}
      </div>
    </Screen>
  )
}

/* ---------- 3. View assigned activities ---------- */

export function AssignedActivitiesScreen() {
  return (
    <Screen label="The activities in a calculus classroom: one ready to start and two completed">
      <AppBar title={CLASS_NAME} user={STUDENT} />
      <div className="flex min-h-0 flex-1">
        <div className="w-[46%] space-y-1.5 border-r border-slate-200 bg-white p-2 sm:space-y-2 sm:p-3">
          <div className={`${card} p-2 sm:p-3`}>
            <div className="flex items-center gap-2">
              <Clock className="h-3 w-3 flex-shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="truncate text-[10px] font-semibold text-slate-900 sm:text-xs">Area Under a Curve</div>
                <div className="text-[9px] text-slate-500 sm:text-[10px]">Assigned</div>
              </div>
            </div>
            <div className="mt-2 rounded bg-slate-900 py-1.5 text-center text-[10px] font-medium text-white sm:rounded-md sm:py-2 sm:text-[11px]">
              Start Activity
            </div>
          </div>
          {['Antiderivatives', 'Summing Thin Strips'].map((title) => (
            <div key={title} className={`${card} flex items-center gap-2 p-2 sm:px-3 sm:py-2.5`}>
              <CheckCircle2 className="h-3 w-3 flex-shrink-0 text-green-600 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[10px] font-semibold text-slate-900 sm:text-xs">{title}</div>
                <div className="text-[9px] text-slate-500 sm:text-[10px]">Completed</div>
              </div>
              <ChevronRight className="h-3 w-3 flex-shrink-0 text-slate-400" aria-hidden="true" />
            </div>
          ))}
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-1.5 p-3 text-center sm:gap-2">
          <BookOpen className="h-6 w-6 text-slate-300 sm:h-9 sm:w-9" strokeWidth={1.5} aria-hidden="true" />
          <div className="text-[11px] font-semibold text-slate-900 sm:text-sm">{CLASS_NAME}</div>
          <div className="text-[10px] sm:text-[11px]">Select an activity to get started</div>
        </div>
      </div>
    </Screen>
  )
}

/* ---------- 5. Track progress ---------- */

const SCORE = 96
const SCORE_FRAMES: Frame<number>[] = Array.from({ length: SCORE / 4 + 1 }, (_, step) => ({
  state: step * 4,
  // Slows down as it settles on the score
  hold: step === 0 ? 300 : 22 + (step * step) / 14,
}))

export function FeedbackScreen() {
  const { ref, state: score } = useDemoPlayer(SCORE_FRAMES)
  return (
    <div ref={ref} className="h-full">
      <Screen label={`Feedback after the lesson: an understanding score of ${SCORE}% and praise for asking why integration gives an area`}>
        <AppBar title="Area Under a Curve" user={STUDENT} />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 bg-white px-5 py-3 sm:gap-3.5 sm:px-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-slate-900 sm:text-base">Activity Complete</div>
              <div className="text-[10px] sm:text-xs">Understanding Score</div>
            </div>
            <div className="text-2xl font-bold leading-none tabular-nums text-slate-900 sm:text-4xl">{score}%</div>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-slate-900 transition-[width] duration-150 ease-linear" style={{ width: `${score}%` }} />
          </div>
          <div className="text-[10px] leading-[1.6] sm:text-xs sm:leading-[1.7]">
            <strong className="font-semibold text-slate-900">Excellent work, Millicent!</strong> You saw the strips close in on 9, then
            integrated{' '}
            <Maths>
              <V>x</V>
              <Sup>2</Sup>
            </Maths>{' '}
            to get it exactly. Asking why an antiderivative gives an area took you to the big idea of calculus.
          </div>
          <div className="grid grid-cols-3 gap-3 border-t border-slate-200 pt-2 sm:pt-3">
            {[['Time spent', '12 min'], ['Messages', '14'], ['Exchanges', '7']].map(([label, value]) => (
              <div key={label}>
                <div className="text-[9px] uppercase tracking-wide text-slate-500 sm:text-[10px]">{label}</div>
                <div className="text-[11px] font-semibold text-slate-900 sm:text-sm">{value}</div>
              </div>
            ))}
          </div>
        </div>
      </Screen>
    </div>
  )
}
