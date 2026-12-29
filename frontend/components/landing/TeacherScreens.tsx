'use client'

import { BookOpen, Calendar, ChevronRight, Eye, FileText, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react'
import { AppBar, Caret, CLASS_NAME, JOIN_CODE, Screen, TEACHER, TeacherTabs } from './demoUi'
import { typeText, useDemoPlayer, type Frame } from './useDemoPlayer'

/**
 * The For Teachers demos: the teacher's side of the calculus lesson that the
 * student preview plays. All names and scores are made up.
 */

const card = 'rounded-md border border-slate-200 bg-white shadow-sm sm:rounded-lg'
const darkButton =
  'flex items-center gap-1 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-[10px] font-medium text-white transition-transform duration-150 sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-[11px]'

function BookTile() {
  return (
    <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded bg-slate-900 text-white sm:h-9 sm:w-9 sm:rounded-md">
      <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
    </span>
  )
}

/* ---------- 1. Create a classroom ---------- */

const CLASSROOM_FRAMES: Frame<{ pressed: boolean; created: boolean }>[] = [
  { state: { pressed: false, created: false }, hold: 1300 },
  { state: { pressed: true, created: false }, hold: 180 },
  { state: { pressed: false, created: false }, hold: 260 },
  { state: { pressed: false, created: true }, hold: 0 },
]

export function ClassroomsScreen() {
  const { ref, state } = useDemoPlayer(CLASSROOM_FRAMES)
  const classrooms = [
    ...(state.created
      ? [{ name: CLASS_NAME, about: 'From strips under a curve to the exact area, and why it works.', code: JOIN_CODE }]
      : []),
    { name: 'Calculus: Rates of Change', about: 'Gradients, derivatives and the chain rule.', code: '2B8F1D' },
  ]
  return (
    <div ref={ref} className="h-full">
      <Screen label="A teacher creates a calculus classroom and gets a join code to share">
        <AppBar user={TEACHER} />
        <div className="space-y-2 px-4 py-3 sm:space-y-3 sm:px-12 sm:py-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-slate-900 sm:text-lg">My Classrooms</div>
              <div className="text-[10px] sm:text-xs">Select a classroom to manage activities</div>
            </div>
            <span className={`${darkButton} ${state.pressed ? 'scale-95' : ''}`}>
              <Plus className="h-3 w-3" aria-hidden="true" />
              New Classroom
            </span>
          </div>
          {classrooms.map((room) => (
            <div key={room.code} className={`${card} demo-rise flex items-center gap-2.5 p-2.5 sm:gap-3 sm:p-3.5`}>
              <BookTile />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-semibold text-slate-900 sm:text-[13px]">{room.name}</div>
                <div className="truncate text-[10px] sm:text-[11px]">{room.about}</div>
                <span
                  className={`mt-1 inline-block rounded px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] ${
                    room.code === JOIN_CODE ? 'bg-blue-100 text-blue-800' : 'bg-slate-100'
                  }`}
                >
                  Join Code: {room.code}
                </span>
              </div>
              <ChevronRight className="h-4 w-4 flex-shrink-0 text-slate-500" aria-hidden="true" />
            </div>
          ))}
        </div>
      </Screen>
    </div>
  )
}

/* ---------- 2. Create activities ---------- */

interface ActivityForm {
  field: number
  title: string
  topic: string
  description: string
  uploaded: boolean
}

const ACTIVITY_FRAMES: Frame<ActivityForm>[] = (() => {
  const title = 'Area Under a Curve'
  const topic = 'Definite integrals'
  const description = 'Start with strips, then integrate. Let students ask why before giving them the rule.'
  const empty: ActivityForm = { field: 0, title: '', topic: '', description: '', uploaded: false }
  const filled: ActivityForm = { ...empty, title, topic, description }
  return [
    { state: empty, hold: 700 },
    ...typeText(title, (typed) => ({ ...empty, title: typed })),
    { state: { ...empty, title, field: 1 }, hold: 450 },
    ...typeText(topic, (typed) => ({ ...empty, title, topic: typed, field: 1 })),
    { state: { ...empty, title, topic, field: 2 }, hold: 450 },
    ...typeText(description, (typed) => ({ ...empty, title, topic, description: typed, field: 2 })),
    { state: { ...filled, field: -1 }, hold: 700 },
    { state: { ...filled, field: -1, uploaded: true }, hold: 0 },
  ]
})()

function Field({ label, value, hint, active, tall }: { label: string; value: string; hint: string; active: boolean; tall?: boolean }) {
  return (
    <div>
      <div className="mb-0.5 text-[10px] font-medium text-slate-900 sm:text-[11px]">{label}</div>
      <div
        className={`rounded border bg-white px-2 py-1 text-[10px] leading-[1.45] transition-colors duration-200 sm:rounded-md sm:text-[11px] ${
          tall ? 'h-[4.1em] sm:h-[4.2em]' : 'truncate'
        } ${active ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-300'}`}
      >
        {value ? <span className="text-slate-900">{value}</span> : <span className="text-slate-400">{active ? '' : hint}</span>}
        {active && <Caret />}
        {'\u200b'}
      </div>
    </div>
  )
}

export function CreateActivityScreen() {
  const { ref, state } = useDemoPlayer(ACTIVITY_FRAMES)
  return (
    <div ref={ref} className="h-full">
      <Screen label="A teacher writes a calculus activity called Area Under a Curve and uploads their own notes for it">
        <AppBar title={CLASS_NAME} user={TEACHER} />
        <div className="grid min-h-0 flex-1 grid-cols-[1.25fr_1fr] gap-3 p-3 sm:gap-5 sm:p-5">
          <div className="min-w-0 space-y-1.5 sm:space-y-2.5">
            <div className="text-xs font-bold text-slate-900 sm:text-sm">Create Activity</div>
            <Field label="Activity Title" value={state.title} hint="e.g., Algebra Basics" active={state.field === 0} />
            <Field label="Topic" value={state.topic} hint="e.g., Solving Linear Equations" active={state.field === 1} />
            <Field label="Description" value={state.description} hint="What should the AI teach?" active={state.field === 2} tall />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5 sm:gap-2.5">
            <div className="text-[10px] font-semibold text-slate-900 sm:pt-0.5 sm:text-xs">Knowledge Source</div>
            <div className="rounded bg-slate-900 p-2 text-white sm:rounded-lg sm:p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold sm:text-[11px]">
                <FileText className="h-3 w-3" aria-hidden="true" />
                Teacher Documents
              </div>
              <div className="mt-0.5 text-[9px] text-slate-300 sm:text-[10px]">Teaches strictly from your files</div>
            </div>
            <div className="flex min-h-[44px] items-center justify-center rounded border border-dashed border-slate-300 bg-white p-2 text-center text-[10px] sm:min-h-[70px] sm:rounded-lg sm:text-[11px]">
              {state.uploaded ? (
                <span className="demo-rise flex min-w-0 items-center gap-1.5 font-medium text-green-700">
                  <FileText className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                  <span className="truncate">integration-notes.pdf</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <Upload className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                  Drop your notes here
                </span>
              )}
            </div>
            <span className={`${darkButton} ml-auto mt-auto transition-opacity duration-300 ${state.uploaded ? '' : 'opacity-40'}`}>
              Next
              <ChevronRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </div>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- 3. Manage activities ---------- */

const ACTIVITIES = [
  { title: 'Area Under a Curve', about: 'From strips to the definite integral, and why it works.', level: 'Intermediate' },
  { title: 'Integration by Substitution', about: 'Undo the chain rule by choosing a good u.', level: 'Advanced' },
  { title: 'Volumes of Revolution', about: 'Spin a curve around an axis and add up the discs.', level: 'Advanced' },
]

export function ActivitiesScreen() {
  return (
    <Screen label="A teacher's list of calculus activities, each with edit and delete buttons">
      <AppBar title={CLASS_NAME} user={TEACHER} />
      <TeacherTabs active="Activities" />
      <div className="space-y-1.5 p-3 sm:space-y-2 sm:px-6 sm:py-3">
        <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
          Manage and organize your activities
          <span className={darkButton}>
            <Plus className="h-3 w-3" aria-hidden="true" />
            Create Activity
          </span>
        </div>
        {ACTIVITIES.map((activity) => (
          <div key={activity.title} className={`${card} flex items-center gap-2.5 px-2.5 py-1.5 sm:gap-3 sm:px-3.5 sm:py-2`}>
            <BookOpen className="h-3.5 w-3.5 flex-shrink-0 text-slate-500 sm:h-4 sm:w-4" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-semibold text-slate-900 sm:text-[13px]">{activity.title}</div>
              <div className="truncate text-[10px] sm:text-[11px]">{activity.about}</div>
              <div className="mt-0.5 hidden items-center gap-2 text-[10px] text-slate-500 xl:flex">
                {activity.level}
                <Calendar className="h-2.5 w-2.5" aria-hidden="true" />
                This week
              </div>
            </div>
            <Pencil className="h-3 w-3 flex-shrink-0 text-slate-500 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <Trash2 className="h-3 w-3 flex-shrink-0 text-slate-500 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          </div>
        ))}
      </div>
    </Screen>
  )
}

/* ---------- 4. Fine-tune the tutor ---------- */

const EXAMPLE = [
  { label: 'What the student said', text: 'Why does an area come from an antiderivative?', tone: 'bg-blue-100 text-blue-800' },
  { label: 'What’s going on', text: 'They can use the rule, but they don’t see why it gives an area.', tone: 'bg-amber-100 text-amber-900' },
  {
    label: 'How to help',
    text: 'Praise the question. Move the right edge by dx and ask how much area was added. Let them spot that the area grows at the rate x².',
    tone: 'bg-green-100 text-green-800',
  },
]

const FINE_TUNING_FRAMES: Frame<{ field: number; typed: string }>[] = [
  { state: { field: 0, typed: '' }, hold: 600 },
  ...EXAMPLE.flatMap(({ text }, field) => [
    ...typeText(text, (typed) => ({ field, typed })),
    { state: { field, typed: text }, hold: 600 },
  ]),
  { state: { field: EXAMPLE.length, typed: '' }, hold: 0 },
]

export function FineTuningScreen() {
  const { ref, state } = useDemoPlayer(FINE_TUNING_FRAMES)
  return (
    <div ref={ref} className="h-full">
      <Screen label="A teacher shows MathMentor how to answer a student who asks why an area comes from an antiderivative">
        <AppBar title={CLASS_NAME} user={TEACHER} />
        <TeacherTabs active="Fine-Tuning" />
        <div className="p-3 sm:px-6 sm:py-4">
          <div className="text-xs font-bold text-slate-900 sm:text-sm">Your Teaching Examples</div>
          <div className={`${card} mt-1.5 space-y-1.5 p-2.5 sm:mt-2.5 sm:space-y-3 sm:p-4`}>
            {EXAMPLE.map((part, index) => (
              <div key={part.label} className="flex gap-2 sm:gap-2.5">
                <span className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full text-[9px] font-semibold sm:h-5 sm:w-5 sm:text-[10px] ${part.tone}`}>
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-semibold text-slate-900 sm:text-xs">{part.label}</div>
                  {/* The full text holds its place, so the card never changes size */}
                  <div className="grid text-[10px] leading-[1.45] sm:text-[11px]">
                    <span className="invisible [grid-area:1/1]">{part.text}</span>
                    <span className="[grid-area:1/1]">
                      {index < state.field ? part.text : index === state.field ? state.typed : ''}
                      {index === state.field && <Caret />}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- 5 and 6. Progress and analytics ---------- */

const BAR_FRAMES: Frame<boolean>[] = [
  { state: false, hold: 250 },
  { state: true, hold: 0 },
]

function Bar({ percent, filled, tone }: { percent: number; filled: boolean; tone: string }) {
  return (
    <div className="h-1 overflow-hidden rounded-full bg-slate-200 sm:h-1.5">
      <div
        className={`h-full origin-left rounded-full transition-transform duration-1000 ease-out motion-reduce:transition-none ${tone}`}
        style={{ width: `${percent}%`, transform: `scaleX(${filled ? 1 : 0})` }}
      />
    </div>
  )
}

const RESULTS = [
  { title: 'Area Under a Curve', score: 96, feedback: 'Asks why each step works, and used it to explain the integral.' },
  { title: 'Integration by Substitution', score: 90, feedback: 'Picks a good u. Needs practice changing the limits.' },
  { title: 'Volumes of Revolution', score: 90, feedback: 'Sets up the discs well. Check the squared radius.' },
]

export function StudentProgressScreen() {
  const { ref, state: filled } = useDemoPlayer(BAR_FRAMES)
  return (
    <div ref={ref} className="h-full">
      <Screen label="One student's scores and feedback across three calculus activities">
        <AppBar title={CLASS_NAME} user={TEACHER} />
        <TeacherTabs active="Analytics" />
        <div className="space-y-1.5 p-2.5 sm:space-y-2 sm:px-6 sm:py-2.5">
          <div className="flex items-end justify-between gap-3">
            <div className="text-xs font-bold text-slate-900 sm:text-base">Millicent</div>
            <div className="flex gap-4 text-right sm:gap-7">
              {[['Average', '92%'], ['Completed', '3 / 3'], ['Range', '90–96%']].map(([label, value]) => (
                <div key={label}>
                  <div className="text-[9px] uppercase tracking-wide sm:text-[10px]">{label}</div>
                  <div className="text-xs text-slate-900 sm:text-base">{value}</div>
                </div>
              ))}
            </div>
          </div>
          {RESULTS.map((result) => (
            <div key={result.title} className={`${card} px-2.5 py-1.5 sm:px-3.5 sm:py-2`}>
              <div className="mb-1 flex justify-between gap-2 text-[10px] font-semibold text-slate-900 sm:text-xs">
                <span className="truncate">{result.title}</span>
                {result.score}%
              </div>
              <Bar percent={result.score} filled={filled} tone="bg-blue-600" />
              <div className="mt-1 truncate text-[10px] sm:text-[11px]">{result.feedback}</div>
            </div>
          ))}
        </div>
      </Screen>
    </div>
  )
}

const STUDENTS = [
  { name: 'Millicent', done: 3, score: 92 },
  { name: 'Brian', done: 2, score: 78 },
  { name: 'Faith', done: 2, score: 64 },
]

export function AnalyticsScreen() {
  const { ref, state: filled } = useDemoPlayer(BAR_FRAMES)
  return (
    <div ref={ref} className="h-full">
      <Screen label="Class analytics showing who is most active, who needs attention, and each student's progress and score">
        <AppBar title={CLASS_NAME} user={TEACHER} />
        <TeacherTabs active="Analytics" />
        <div className="space-y-2 p-3 sm:space-y-3.5 sm:px-6 sm:py-4">
          <div className="grid grid-cols-4 gap-2">
            {[['Most active', 'Millicent'], ['Needs attention', 'Faith'], ['Class average', '78%'], ['Completed', '7 of 9']].map(([label, value]) => (
              <div key={label} className="min-w-0">
                <div className="text-[9px] leading-tight sm:text-[10px]">{label}</div>
                <div className={`text-[11px] font-semibold sm:text-sm ${label === 'Needs attention' ? 'text-amber-700' : 'text-slate-900'}`}>
                  {value}
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-1.5 rounded border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-500 sm:rounded-md sm:py-1.5 sm:text-[11px]">
            <Search className="h-3 w-3" aria-hidden="true" />
            Search students...
          </div>
          <div className={card}>
            <div className="grid grid-cols-[1.2fr_1.5fr_0.7fr_auto] gap-3 border-b border-slate-200 px-2.5 py-1 text-[9px] uppercase tracking-wide sm:px-3.5 sm:py-1.5 sm:text-[10px]">
              <span>Student</span>
              <span>Progress</span>
              <span className="text-right">Score</span>
              <span className="w-3" />
            </div>
            {STUDENTS.map((student) => (
              <div
                key={student.name}
                className="grid grid-cols-[1.2fr_1.5fr_0.7fr_auto] items-center gap-3 border-b border-slate-100 px-2.5 py-1.5 text-[10px] last:border-0 sm:px-3.5 sm:py-2.5 sm:text-xs"
              >
                <span className="font-medium text-slate-900">{student.name}</span>
                <span className="flex items-center gap-2">
                  <span className="flex-1">
                    <Bar percent={(student.done / 3) * 100} filled={filled} tone={student.done === 3 ? 'bg-green-600' : 'bg-amber-500'} />
                  </span>
                  {student.done}/3
                </span>
                <span className="text-right font-semibold text-slate-900">{student.score}%</span>
                <Eye className="h-3 w-3 text-slate-500" aria-hidden="true" />
              </div>
            ))}
          </div>
        </div>
      </Screen>
    </div>
  )
}
