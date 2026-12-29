'use client'

import { useState } from 'react'
import { BookOpen, CheckCircle2, ChevronRight, Clock, PlusCircle, Users } from 'lucide-react'
import { AppBar, Caret, JOIN_CODE, pressable, Screen, useScreens } from './demoUi'
import LessonPlayer from './LessonPlayer'
import { BOX_LESSON } from './lessons/box'
import { COASTER_LESSON } from './lessons/coaster'
import { STUDENT } from './lessons/lesson'
import { typeText, useDemoPlayer, type Frame } from './useDemoPlayer'

/**
 * The student demo: a small working copy of the student side of the app. Each
 * device opens on its own screen, and the buttons lead to the others.
 * Names and scores are made up.
 */

const card = 'rounded-md border border-slate-200 bg-white shadow-sm sm:rounded-lg'

interface Activity {
  title: string
  score: number
  /** Time spent, messages and exchanges */
  stats: [string, string, string]
  feedback: React.ReactNode
}

interface Room {
  name: string
  about: string
  joined: string
  /** The lesson waiting to be started, and what it leads to */
  lesson: 'box' | 'coaster'
  assigned: Activity
  completed: Activity[]
}

const OPTIMIZING: Room = {
  name: 'Calculus: Highs and Lows',
  about: 'Use derivatives to find the biggest, the smallest and the best.',
  joined: 'Joined today',
  lesson: 'box',
  assigned: {
    title: BOX_LESSON.title,
    score: 96,
    stats: ['13 min', '14', '7'],
    feedback: (
      <>
        <strong className="font-semibold text-slate-900">Excellent work, {STUDENT}!</strong> You saw that the best box is where the curve is flat, and
        you ruled out x = 6 because there would be no card left. Always asking whether an answer makes sense is a great habit.
      </>
    ),
  },
  completed: [
    {
      title: 'The Power Rule',
      score: 90,
      stats: ['9 min', '10', '5'],
      feedback: 'You used the rule quickly and correctly, even with negative powers. Next time, rewrite roots as powers before you start.',
    },
    {
      title: 'Where Is the Curve Flat?',
      score: 88,
      stats: ['11 min', '12', '6'],
      feedback: 'You set the derivative to zero without being told. Remember to check both sides, so you know if it is a high point or a low one.',
    },
  ],
}

const SLOPES: Room = {
  name: 'Calculus: Slopes and Change',
  about: 'How fast is it changing right now? Meet the derivative.',
  joined: 'Joined last week',
  lesson: 'coaster',
  assigned: {
    title: COASTER_LESSON.title,
    score: 94,
    stats: ['12 min', '13', '6'],
    feedback: (
      <>
        <strong className="font-semibold text-slate-900">Lovely work, {STUDENT}!</strong> You asked how a curve can have one slope, then worked out
        for yourself that it is zero at the top of the hill. You are ready to use it to find highs and lows.
      </>
    ),
  },
  completed: [
    {
      title: 'Getting Close: Limits',
      score: 92,
      stats: ['10 min', '12', '6'],
      feedback: 'You explained what happens as x gets close to a value without ever reaching it. That idea is behind everything that comes next.',
    },
    {
      title: 'Average Speed',
      score: 86,
      stats: ['14 min', '16', '8'],
      feedback: 'You read the graph well and found each average speed. Write the units every time, and the last two would have been right.',
    },
  ],
}

const ROOMS = [OPTIMIZING, SLOPES]

/* ---------- Join a classroom ---------- */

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

function JoinClassroom({ onHome, onEnter }: { onHome: () => void; onEnter: () => void }) {
  const { ref, state, skipTo } = useDemoPlayer(JOIN_FRAMES)
  const ready = state.code === JOIN_CODE
  return (
    <div ref={ref} className="h-full">
      <Screen label="A student types the join code from their teacher and joins the calculus classroom">
        <AppBar user={STUDENT} onHome={onHome} />
        <div className="flex min-h-0 flex-1 items-center justify-center p-3">
          <div className={`${card} flex w-full flex-col items-center gap-3.5 p-5 text-center shadow-md sm:w-[290px] sm:gap-3`}>
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-300 ${
                state.joined ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {state.joined ? <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> : <Users className="h-5 w-5" aria-hidden="true" />}
            </span>
            <div>
              <div className="text-sm font-bold text-slate-900 sm:text-[15px]">{state.joined ? 'You’re in!' : 'Join a Classroom'}</div>
              <div className="text-[12px] sm:text-xs">{state.joined ? OPTIMIZING.name : 'Enter the join code from your teacher'}</div>
            </div>
            <div
              className={`flex h-11 w-full items-center justify-center rounded-md border-2 font-mono text-sm tracking-[0.25em] transition-colors duration-300 sm:h-11 sm:text-lg ${
                state.joined ? 'border-green-500 bg-green-50' : 'border-blue-400 bg-white'
              }`}
            >
              {state.code ? <span className="text-slate-900">{state.code}</span> : <span className="text-slate-300">ABC123</span>}
              {!ready && state.code && <Caret />}
            </div>
            <button
              type="button"
              onClick={state.joined ? onEnter : () => skipTo((next) => next.joined)}
              className={`${pressable} w-full rounded-md py-1.5 text-[13px] font-medium text-white duration-200 sm:py-2.5 sm:text-xs ${
                state.joined ? 'bg-green-700 hover:bg-green-800' : ready ? 'bg-slate-900 hover:bg-slate-700' : 'bg-slate-500 hover:bg-slate-600'
              } ${state.pressed ? 'scale-[0.97]' : ''}`}
            >
              {state.joined ? 'Go to classroom' : 'Join Classroom'}
            </button>
          </div>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- View classes ---------- */

function MyClasses({ onHome, onJoin, onOpen }: { onHome: () => void; onJoin: () => void; onOpen: (room: Room) => void }) {
  return (
    <Screen label="A student's two calculus classrooms, ready to open">
      <AppBar user={STUDENT} onHome={onHome} />
      <div className="space-y-3 px-3.5 py-4 sm:px-12 sm:py-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-base font-bold text-slate-900 sm:text-lg">My Classrooms</div>
            <div className="text-[12px] sm:text-xs">Select a classroom to start learning</div>
          </div>
          <button
            type="button"
            onClick={onJoin}
            className={`${pressable} flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-900 px-3 py-2 text-[12px] font-medium text-white hover:bg-slate-700 sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-[11px]`}
          >
            <PlusCircle className="h-3 w-3" aria-hidden="true" />
            <span>Join<span className="sr-only sm:not-sr-only"> Classroom</span></span>
          </button>
        </div>
        {ROOMS.map((room) => (
          <button
            key={room.name}
            type="button"
            onClick={() => onOpen(room)}
            className={`${card} ${pressable} flex w-full items-center gap-2.5 p-2.5 text-left hover:border-slate-400 active:scale-[0.99] sm:gap-3 sm:p-3.5`}
          >
            <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded bg-slate-900 text-white sm:h-9 sm:w-9 sm:rounded-md">
              <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </span>
            <span className="block min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-slate-900 sm:text-[13px]">{room.name}</span>
              <span className="line-clamp-2 text-[12px] sm:line-clamp-1 sm:text-[11px]">{room.about}</span>
              <span className="mt-0.5 flex items-center gap-1 text-[12px] text-slate-500 sm:text-[10px]">
                <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                {room.joined}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 flex-shrink-0 text-slate-500" aria-hidden="true" />
          </button>
        ))}
      </div>
    </Screen>
  )
}

/* ---------- View assigned activities ---------- */

function AssignedActivities({
  room,
  onHome,
  onStart,
  onReview,
}: {
  room: Room
  onHome: () => void
  onStart: () => void
  onReview: (activity: Activity) => void
}) {
  return (
    <Screen label={`The activities in ${room.name}`}>
      <AppBar title={room.name} user={STUDENT} onHome={onHome} />
      <div className="flex min-h-0 flex-1">
        <div className="w-full space-y-2.5 bg-white p-3.5 sm:w-[46%] sm:space-y-2 sm:border-r sm:border-slate-200 sm:p-3">
          <div className={`${card} p-3`}>
            <div className="flex items-center gap-2">
              <Clock className="h-3 w-3 flex-shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="truncate text-[12px] font-semibold text-slate-900 sm:text-xs">{room.assigned.title}</div>
                <div className="text-[11px] text-slate-500 sm:text-[10px]">Assigned</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onStart}
              className={`${pressable} mt-2.5 w-full rounded-md bg-slate-900 py-2.5 text-center text-[12px] font-medium text-white hover:bg-slate-700 sm:mt-2 sm:py-2 sm:text-[11px]`}
            >
              Start Activity
            </button>
          </div>
          {room.completed.map((activity) => (
            <button
              key={activity.title}
              type="button"
              onClick={() => onReview(activity)}
              className={`${card} ${pressable} flex w-full items-center gap-2 p-3 text-left hover:border-slate-400 active:scale-[0.99] sm:py-2.5`}
            >
              <CheckCircle2 className="h-3 w-3 flex-shrink-0 text-green-600 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="block min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold text-slate-900 sm:text-xs">{activity.title}</span>
                <span className="block text-[11px] text-slate-500 sm:text-[10px]">Completed</span>
              </span>
              <ChevronRight className="h-3 w-3 flex-shrink-0 text-slate-400" aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="hidden flex-1 flex-col items-center justify-center gap-2 p-3 text-center sm:flex">
          <BookOpen className="h-6 w-6 text-slate-300 sm:h-9 sm:w-9" strokeWidth={1.5} aria-hidden="true" />
          <div className="text-[13px] font-semibold text-slate-900 sm:text-sm">{room.name}</div>
          <div className="text-[12px] sm:text-[11px]">Select an activity to get started</div>
        </div>
      </div>
    </Screen>
  )
}

/* ---------- Track progress ---------- */

const SCORE_STEPS = 24
/** How full the score is, from 0 to 1. */
const SCORE_FRAMES: Frame<number>[] = Array.from({ length: SCORE_STEPS + 1 }, (_, step) => ({
  state: step / SCORE_STEPS,
  // Slows down as it settles on the score
  hold: step === 0 ? 300 : 22 + (step * step) / 14,
}))

function Feedback({ activity, onHome, onBack }: { activity: Activity; onHome: () => void; onBack: () => void }) {
  const { ref, state: filled } = useDemoPlayer(SCORE_FRAMES)
  const score = Math.round(activity.score * filled)
  return (
    <div ref={ref} className="h-full">
      <Screen label={`Feedback after ${activity.title}: an understanding score of ${activity.score}%`}>
        <AppBar title={activity.title} user={STUDENT} onHome={onHome} />
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-4 bg-white px-5 py-2 sm:gap-3 sm:px-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-slate-900 sm:text-base">Activity Complete</div>
              <div className="text-[12px] sm:text-xs">Understanding Score</div>
            </div>
            <div className="text-2xl font-bold leading-none tabular-nums text-slate-900 sm:text-4xl">{score}%</div>
          </div>
          <div className="h-1.5 flex-shrink-0 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-slate-900 transition-[width] duration-150 ease-linear" style={{ width: `${score}%` }} />
          </div>
          <div className="text-[12px] leading-[1.6] sm:text-xs sm:leading-[1.7]">{activity.feedback}</div>
          <div className="grid grid-cols-3 gap-3 border-t border-slate-200 pt-2">
            {['Time spent', 'Messages', 'Exchanges'].map((label, index) => (
              <div key={label}>
                <div className="text-[11px] uppercase tracking-wide text-slate-500 sm:text-[10px]">{label}</div>
                <div className="text-[13px] font-semibold text-slate-900 sm:text-sm">{activity.stats[index]}</div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={onBack}
            className={`${pressable} w-full rounded-md bg-slate-900 py-2.5 text-[12px] font-medium text-white hover:bg-slate-700 sm:py-2 sm:text-[11px]`}
          >
            Back to activities
          </button>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- The app ---------- */

type StudentScreen = 'join' | 'classes' | 'activities' | 'lesson' | 'feedback'

export default function StudentDemo({ start, lesson = 'box' }: { start: StudentScreen; lesson?: Room['lesson'] }) {
  const { ref, screen, go } = useScreens(start)
  const [room, setRoom] = useState(lesson === 'coaster' ? SLOPES : OPTIMIZING)
  const [activity, setActivity] = useState(room.assigned)

  const goHome = () => go('classes')
  const open = (next: Room) => {
    setRoom(next)
    go('activities')
  }
  const review = (next: Activity) => {
    setActivity(next)
    go('feedback')
  }
  const play = { onHome: goHome, onResults: () => review(room.assigned) }

  return (
    <div ref={ref} tabIndex={-1} className="h-full focus:outline-none">
      {screen === 'join' && <JoinClassroom onHome={goHome} onEnter={() => open(OPTIMIZING)} />}
      {screen === 'classes' && <MyClasses onHome={goHome} onJoin={() => go('join')} onOpen={open} />}
      {screen === 'activities' && <AssignedActivities room={room} onHome={goHome} onStart={() => go('lesson')} onReview={review} />}
      {screen === 'lesson' && (room.lesson === 'coaster' ? <LessonPlayer lesson={COASTER_LESSON} {...play} /> : <LessonPlayer lesson={BOX_LESSON} {...play} />)}
      {screen === 'feedback' && <Feedback activity={activity} onHome={goHome} onBack={() => go('activities')} />}
    </div>
  )
}
