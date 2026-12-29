'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, BookOpen, Brain, Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Eye, FileText, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react'
import { MAX_PLAN_STEPS, toPlanSteps } from '@/lib/lesson'
import { AppBar, Caret, fieldBox, JOIN_CODE, pressable, Screen, smallField, TEACHER, TeacherTabs, useScreens, type TeacherTab } from './demoUi'
import { averageOf, MOMENTS, resultsFor, ROOMS, STUDENTS, type Activity, type Room, type Student } from './teacherDemoData'
import { typeText, useDemoPlayer, type Frame } from './useDemoPlayer'

/**
 * The teacher demo: a small working copy of the teacher's side of the app,
 * with the lesson that the student demo plays. Each device opens on its own
 * screen, and the buttons lead to the others.
 */

const card = 'rounded-md border border-slate-200 bg-white shadow-sm sm:rounded-lg'
const darkButton = `${pressable} flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-900 px-3 py-2 text-[12px] font-medium text-white hover:bg-slate-700 sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-[11px]`
const lightButton = `${pressable} flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-2 text-[12px] font-medium text-slate-700 hover:border-slate-500 sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-[11px]`
const iconButton = `${pressable} -my-1.5 flex-shrink-0 rounded p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900`

interface Nav {
  room: Room
  onHome: () => void
  onTab: (tab: TeacherTab) => void
}

/* ---------- Create a classroom ---------- */

const CLASSROOM_FRAMES: Frame<{ pressed: boolean; created: boolean }>[] = [
  { state: { pressed: false, created: false }, hold: 1300 },
  { state: { pressed: true, created: false }, hold: 180 },
  { state: { pressed: false, created: false }, hold: 260 },
  { state: { pressed: false, created: true }, hold: 0 },
]

function Classrooms({ created, onHome, onOpen }: { created: boolean; onHome: () => void; onOpen: (room: Room) => void }) {
  const { ref, state, jumpTo } = useDemoPlayer(CLASSROOM_FRAMES, { finished: created })
  return (
    <div ref={ref} className="h-full">
      <Screen label="A teacher creates a calculus classroom and gets a join code to share">
        <AppBar user={TEACHER} onHome={onHome} />
        <div className="space-y-3 px-3.5 py-4 sm:px-12 sm:py-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-base font-bold text-slate-900 sm:text-lg">My Classrooms</div>
              <div className="text-[12px] sm:text-xs">Select a classroom to manage activities</div>
            </div>
            {/* Shows the new classroom arriving, however often it is pressed */}
            <button type="button" onClick={() => jumpTo(1)} className={`${darkButton} ${state.pressed ? 'scale-95' : ''}`}>
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>New<span className="sr-only sm:not-sr-only"> Classroom</span></span>
            </button>
          </div>
          {ROOMS.filter((room) => state.created || room.code !== JOIN_CODE).map((room) => (
            <button
              key={room.code}
              type="button"
              onClick={() => onOpen(room)}
              className={`${card} ${pressable} demo-rise flex w-full items-center gap-2.5 p-2.5 text-left hover:border-slate-400 active:scale-[0.99] sm:gap-3 sm:p-3.5`}
            >
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded bg-slate-900 text-white sm:h-9 sm:w-9 sm:rounded-md">
                <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              </span>
              <span className="block min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-slate-900">{room.name}</span>
                <span className="line-clamp-2 text-[12px] sm:line-clamp-1 sm:text-[11px]">{room.about}</span>
                <span
                  className={`mt-1 inline-block rounded px-1.5 py-0.5 font-mono text-[11px] sm:text-[10px] ${
                    room.code === JOIN_CODE ? 'bg-blue-100 text-blue-800' : 'bg-slate-100'
                  }`}
                >
                  Join Code: {room.code}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 flex-shrink-0 text-slate-500" aria-hidden="true" />
            </button>
          ))}
        </div>
      </Screen>
    </div>
  )
}

/* ---------- Create an activity: details, settings, then the lesson plan ---------- */

type Source = 'documents' | 'general'

interface ActivityForm {
  field: number
  title: string
  topic: string
  description: string
  notes: 'none' | 'reading' | 'ready'
}

function writeActivity({ activities: [{ title, topic }], description }: Room): Frame<ActivityForm>[] {
  const empty: ActivityForm = { field: 0, title: '', topic: '', description: '', notes: 'none' }
  const filled: ActivityForm = { ...empty, title, topic, description, field: -1 }
  return [
    { state: empty, hold: 700 },
    ...typeText(title, (typed) => ({ ...empty, title: typed })),
    { state: { ...empty, title, field: 1 }, hold: 450 },
    ...typeText(topic, (typed) => ({ ...empty, title, topic: typed, field: 1 })),
    { state: { ...empty, title, topic, field: 2 }, hold: 450 },
    ...typeText(description, (typed) => ({ ...empty, title, topic, description: typed, field: 2 })),
    { state: filled, hold: 700 },
    { state: { ...filled, notes: 'reading' }, hold: 1300 },
    { state: { ...filled, notes: 'ready' }, hold: 0 },
  ]
}

const ACTIVITY_FRAMES = new Map(ROOMS.map((room) => [room, writeActivity(room)]))

function Field({ label, value, hint, active, tall }: { label: string; value: string; hint: string; active: boolean; tall?: boolean }) {
  return (
    <div>
      <div className="mb-0.5 text-[12px] font-medium text-slate-900 sm:text-[11px]">{label}</div>
      <div
        className={`rounded-md border bg-white px-2.5 py-1.5 text-[12px] leading-[1.45] transition-colors duration-200 sm:px-2 sm:py-1 sm:text-[11px] ${
          tall ? 'h-[5.6em] sm:h-[4.2em]' : 'truncate'
        } ${active ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-300'}`}
      >
        {value ? <span className="text-slate-900">{value}</span> : <span className="text-slate-400">{active ? '' : hint}</span>}
        {active && <Caret />}
        {'\u200b'}
      </div>
    </div>
  )
}

function Spinner() {
  return <span aria-hidden="true" className="h-3 w-3 flex-shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
}

function TutorAvatar() {
  return (
    <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 sm:h-5 sm:w-5">
      <Brain className="h-2.5 w-2.5 text-white sm:h-3 sm:w-3" aria-hidden="true" />
    </span>
  )
}

const SOURCES: { id: Source; label: string; about: string; Icon: typeof FileText }[] = [
  { id: 'documents', label: 'Teacher Documents', about: 'Teaches strictly from your files', Icon: FileText },
  { id: 'general', label: 'General Knowledge', about: 'Teaches from what MathMentor knows', Icon: Brain },
]

function ActivityDetails({
  room,
  source,
  filledIn,
  onSource,
  onHome,
  onNext,
}: {
  room: Room
  source: Source
  filledIn: boolean
  onSource: (source: Source) => void
  onHome: () => void
  onNext: () => void
}) {
  const { ref, state: form, skipTo } = useDemoPlayer(ACTIVITY_FRAMES.get(room)!, { finished: filledIn })
  const notesReady = form.notes === 'ready'
  const canGoOn = notesReady || (source === 'general' && form.field === -1)
  return (
    <div ref={ref} className="h-full">
      <Screen label="A teacher writes a calculus activity and uploads their own notes for it">
        <AppBar title={room.name} user={TEACHER} onHome={onHome} />
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-3.5 sm:grid sm:grid-cols-[1.25fr_1fr] sm:gap-5 sm:p-5">
          <div className="min-w-0 space-y-2.5">
            <div className="text-sm font-bold text-slate-900">Create Activity</div>
            <Field label="Activity Title" value={form.title} hint="e.g., Algebra Basics" active={form.field === 0} />
            <Field label="Topic" value={form.topic} hint="e.g., Solving Linear Equations" active={form.field === 1} />
            <Field label="Description" value={form.description} hint="What should the AI teach?" active={form.field === 2} tall />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="text-[12px] font-semibold text-slate-900 sm:pt-0.5 sm:text-xs">Knowledge Source</div>
            {SOURCES.map(({ id, label, about, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onSource(id)}
                aria-pressed={source === id}
                className={`${pressable} rounded-md border px-2.5 py-1.5 text-left ${
                  source === id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-900 hover:border-slate-500'
                }`}
              >
                <span className="flex items-center gap-1.5 text-[12px] font-semibold sm:text-[11px]">
                  <Icon className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                <span className={`block truncate text-[11px] sm:text-[10px] ${source === id ? 'text-slate-300' : 'text-slate-500'}`}>{about}</span>
              </button>
            ))}
            {source === 'general' ? (
              <p className="demo-rise text-[12px] sm:text-[11px]">No files needed. You can add your notes later.</p>
            ) : form.notes === 'none' ? (
              <button
                type="button"
                onClick={() => skipTo((next) => next.notes === 'reading')}
                className={`${pressable} flex min-h-[48px] items-center justify-center gap-1.5 rounded border border-dashed border-slate-400 bg-white p-2 text-center text-[12px] hover:border-slate-600 sm:min-h-[62px] sm:rounded-md sm:text-[11px]`}
              >
                <Upload className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                Drop your notes here
              </button>
            ) : (
              <div className="demo-rise flex min-h-[48px] flex-col justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[12px] sm:min-h-[62px] sm:gap-1.5 sm:rounded-md sm:px-2.5 sm:text-[11px]">
                <span className="flex min-w-0 items-center gap-1.5 font-medium text-slate-900">
                  <FileText className={`h-3.5 w-3.5 flex-shrink-0 ${notesReady ? 'text-green-700' : 'text-slate-500'}`} aria-hidden="true" />
                  <span className="truncate">{room.notes}</span>
                </span>
                <span
                  aria-live="polite"
                  className={`flex w-fit items-center gap-1 rounded px-1.5 py-px text-[11px] font-semibold sm:text-[10px] ${
                    notesReady ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {notesReady ? <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" /> : <Spinner />}
                  {notesReady ? 'Ready' : 'Reading your notes'}
                </span>
              </div>
            )}
            <button type="button" onClick={onNext} className={`${darkButton} ml-auto mt-auto duration-300 ${canGoOn ? '' : 'opacity-60'}`}>
              Next
              <ChevronRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </Screen>
    </div>
  )
}

const LEVELS = ['Beginner', 'Intermediate', 'Advanced']
const STYLES = [
  { name: 'Guided', sounds: '“Let’s work out the first strip together. It goes from 0 to 1, so it is 1 wide. Next we need its height.”' },
  { name: 'Socratic', sounds: '“How could you estimate this area using shapes you already know?”' },
  { name: 'Direct', sounds: '“To find the area, split it into strips, work out each one, then add them up. Here is the first.”' },
  { name: 'Discovery', sounds: '“Here is the curve. Try to find the area any way you like, and tell me what you notice.”' },
]

/** A row of choices where one is always picked. */
function Choices({ label, options, value, onPick }: { label: string; options: string[]; value: string; onPick: (option: string) => void }) {
  return (
    <div role="group" aria-label={label}>
      <div className="mb-1 text-[12px] font-medium text-slate-900 sm:text-[11px]">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onPick(option)}
            aria-pressed={option === value}
            className={`${pressable} rounded-md border px-2 py-2 text-[12px] font-medium sm:px-3 sm:py-1.5 sm:text-[11px] ${
              option === value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  )
}

const CREATING_MS = 1300

function ActivitySettings({
  room,
  source,
  onHome,
  onBack,
  onCreate,
}: {
  room: Room
  source: Source
  onHome: () => void
  onBack: () => void
  onCreate: (level: string) => void
}) {
  const [level, setLevel] = useState(room.activities[0].level)
  const [style, setStyle] = useState(STYLES[0].name)
  const [creating, setCreating] = useState(false)
  const finish = useRef(onCreate)
  finish.current = onCreate

  useEffect(() => {
    if (!creating) return
    const timer = setTimeout(() => finish.current(level), CREATING_MS)
    return () => clearTimeout(timer)
  }, [creating, level])

  return (
    <Screen label="A teacher chooses the difficulty and teaching style, then creates the activity">
      <AppBar title={room.name} user={TEACHER} onHome={onHome} />
      <div className="flex min-h-0 flex-1 flex-col gap-4 p-3.5 sm:gap-3.5 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-bold text-slate-900">Activity Settings</div>
          <div className="flex items-center gap-1.5 text-[11px] font-medium sm:text-[10px]">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-green-600 text-white">
              <Check className="h-2.5 w-2.5" strokeWidth={3} aria-label="Done" />
            </span>
            <span className="sr-only sm:not-sr-only">Details</span>
            <span aria-hidden="true" className="h-px w-3 bg-slate-300 sm:w-5" />
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white">2</span>
            <span className="sr-only text-slate-900 sm:not-sr-only">Settings</span>
          </div>
        </div>
        <Choices label="Difficulty" options={LEVELS} value={level} onPick={setLevel} />
        <div>
          <Choices label="Teaching Style" options={STYLES.map(({ name }) => name)} value={style} onPick={setStyle} />
          {/* How the tutor would open the same lesson in the chosen style */}
          <div className={`${card} mt-3 flex gap-2.5 p-3 text-[12px] leading-[1.45] sm:mt-2.5 sm:text-[11px]`}>
            <TutorAvatar />
            <p key={style} aria-live="polite" className="demo-rise min-h-[2.9em] flex-1 text-slate-900">
              {STYLES.find(({ name }) => name === style)?.sounds}
            </p>
          </div>
        </div>
        <div className="mt-auto flex items-center justify-between">
          <button type="button" onClick={onBack} className={lightButton}>
            <ChevronLeft className="h-3 w-3" aria-hidden="true" />
            Previous
          </button>
          <span className="mx-2 hidden min-w-0 flex-1 truncate text-right text-[12px] text-slate-500 sm:block sm:text-[10px]">
            Teaches from {source === 'documents' ? room.notes : 'general knowledge'}
          </span>
          <button type="button" onClick={() => setCreating(true)} disabled={creating} aria-live="polite" className={darkButton}>
            {creating ? <Spinner /> : <Check className="h-3 w-3" aria-hidden="true" />}
            {creating ? 'Creating...' : 'Create Activity'}
          </button>
        </div>
      </div>
    </Screen>
  )
}

function CreateActivity({ room, onHome, onCreate }: { room: Room; onHome: () => void; onCreate: (level: string) => void }) {
  const [step, setStep] = useState<'details' | 'settings'>('details')
  const [filledIn, setFilledIn] = useState(false)
  const [source, setSource] = useState<Source>('documents')

  if (step === 'settings') {
    return <ActivitySettings room={room} source={source} onHome={onHome} onBack={() => setStep('details')} onCreate={onCreate} />
  }
  return (
    <ActivityDetails
      room={room}
      source={source}
      filledIn={filledIn}
      onSource={setSource}
      onHome={onHome}
      onNext={() => {
        setFilledIn(true)
        setStep('settings')
      }}
    />
  )
}

/** Where a teacher changes an activity. The student's side of the plan updates as they type. */
function EditActivity({
  room,
  activity,
  justCreated,
  onHome,
  onSave,
}: {
  room: Room
  activity: Activity
  justCreated: boolean
  onHome: () => void
  onSave: (title: string, plan: string[]) => void
}) {
  const [title, setTitle] = useState(activity.title)
  const [plan, setPlan] = useState(activity.plan.join('\n'))
  const steps = toPlanSteps(plan).slice(0, MAX_PLAN_STEPS)
  const changed = steps.join('\n') !== activity.plan.join('\n')
  const save = () => onSave(title.trim() || activity.title, steps.length ? steps : activity.plan)

  return (
    <Screen label="A teacher edits a lesson plan and sees what students will see">
      <AppBar title={room.name} user={TEACHER} onHome={onHome} />
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-3.5 sm:grid sm:grid-cols-[1.25fr_1fr] sm:gap-5 sm:p-5">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 sm:gap-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            {justCreated ? 'Your lesson is ready' : 'Edit Activity'}
            {justCreated && <Check className="demo-rise h-3.5 w-3.5 rounded-full bg-green-600 p-0.5 text-white sm:h-4 sm:w-4" strokeWidth={4} aria-hidden="true" />}
          </div>
          <label className="block text-[12px] font-medium text-slate-900 sm:text-[11px]">
            Activity Title
            <span className={`${fieldBox} mt-0.5 block h-8 sm:h-[30px]`}>
              <input type="text" value={title} maxLength={40} onChange={(event) => setTitle(event.target.value)} autoComplete="off" className={`${smallField} px-3`} />
            </span>
          </label>
          <label className="flex min-h-0 flex-1 flex-col text-[12px] font-medium text-slate-900 sm:text-[11px]">
            <span>
              Lesson plan <span className="font-normal text-slate-500">(one step per line, up to {MAX_PLAN_STEPS})</span>
            </span>
            <span className={`${fieldBox} mt-0.5 block min-h-0 flex-1`}>
              <textarea value={plan} onChange={(event) => setPlan(event.target.value)} className={`${smallField} resize-none px-3 py-2 leading-[1.7]`} />
            </span>
          </label>
          <p className="text-[11px] leading-snug sm:text-[10px]">
            {justCreated && !changed ? 'Drafted from your instructions. Change anything.' : 'MathMentor teaches these steps in order.'}
          </p>
        </div>
        <div className="flex min-h-0 min-w-0 flex-none flex-col gap-1.5 sm:gap-2.5">
          <div className="text-[12px] font-semibold text-slate-900 sm:pt-0.5 sm:text-xs">What students see</div>
          {/* On a phone the full six steps always have room, so typing never moves the page about */}
          <div className={`${card} h-[154px] overflow-hidden sm:h-auto sm:min-h-0 sm:flex-1`}>
            <div className="flex items-center gap-1.5 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white sm:px-3 sm:py-1.5">
              <FileText className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
              {justCreated && !changed ? 'Lesson plan' : 'Your teacher’s lesson plan'}
            </div>
            <ol className="p-1 sm:space-y-0.5 sm:p-2">
              {steps.map((step, index) => (
                <li
                  key={index}
                  className={`demo-rise flex items-center gap-1.5 rounded-md px-1 py-[2px] text-[12px] leading-tight sm:py-[3px] sm:text-[11px] ${index === 0 ? 'bg-blue-100/70 text-slate-900' : ''}`}
                >
                  <span
                    className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full text-[11px] sm:text-[9px] font-semibold ${
                      index === 0 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 truncate">{step}</span>
                </li>
              ))}
              {steps.length === 0 && <li className="px-1 py-2 text-[12px] text-slate-500 sm:text-[11px]">Type a step to see it here.</li>}
            </ol>
          </div>
          <button type="button" onClick={save} className={`${darkButton} ml-auto`}>
            <Check className="h-3 w-3" aria-hidden="true" />
            Save
          </button>
        </div>
      </div>
    </Screen>
  )
}

/* ---------- Manage activities ---------- */

function Activities({
  room,
  activities,
  added,
  onHome,
  onTab,
  onCreate,
  onEdit,
  onDelete,
}: {
  room: Room
  activities: Activity[]
  added: string | null
  onHome: () => void
  onTab: (tab: TeacherTab) => void
  onCreate: () => void
  onEdit: (activity: Activity) => void
  onDelete: (activity: Activity) => void
}) {
  return (
    <Screen label="A teacher's list of calculus activities, each with edit and delete buttons">
      <AppBar title={room.name} user={TEACHER} onHome={onHome} />
      <TeacherTabs active="Activities" code={room.code} onSelect={onTab} />
      <div className="space-y-2.5 p-3.5 sm:space-y-2 sm:px-6 sm:py-3">
        <div className="flex items-center justify-between gap-2 text-[12px] sm:text-[11px]">
          <span className="sm:hidden">Your activities</span>
          <span className="hidden sm:inline">Manage and organize your activities</span>
          <button type="button" onClick={onCreate} className={darkButton}>
            <Plus className="h-3 w-3" aria-hidden="true" />
            Create Activity
          </button>
        </div>
        {activities.map((activity) => (
          <div key={activity.id} className={`${card} flex items-center gap-2 py-2.5 pl-3 pr-1 sm:gap-3 sm:px-3.5 sm:py-2`}>
            <BookOpen className="hidden h-4 w-4 flex-shrink-0 text-slate-500 sm:block" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900">
                <span className="truncate">{activity.title}</span>
                {activity.id === added && (
                  <span className="demo-rise rounded bg-green-100 px-1.5 py-px text-[11px] font-medium text-green-800 sm:text-[10px]">New</span>
                )}
              </div>
              <div className="line-clamp-2 text-[12px] sm:line-clamp-1 sm:text-[11px]">{activity.about}</div>
              <div className="mt-0.5 hidden items-center gap-2 text-[12px] text-slate-500 xl:flex sm:text-[10px]">
                {activity.level}
                <Calendar className="h-2.5 w-2.5" aria-hidden="true" />
                This week
              </div>
            </div>
            <div className="flex flex-shrink-0">
              <button type="button" onClick={() => onEdit(activity)} aria-label={`Edit ${activity.title}`} className={iconButton}>
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(activity)}
                aria-label={`Delete ${activity.title}`}
                className={`${iconButton} hover:bg-red-50 hover:text-red-700`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
        {activities.length === 0 && (
          <div className="demo-rise rounded-md border border-dashed border-slate-300 py-8 text-center text-[12px] sm:text-xs">
            No activities yet. Create one to get started.
          </div>
        )}
      </div>
    </Screen>
  )
}

/* ---------- Fine-tune the tutor ---------- */

const MOMENT_PARTS = [
  { key: 'said', label: 'What the student said', tone: 'bg-blue-100 text-blue-800' },
  { key: 'goingOn', label: 'What’s going on', tone: 'bg-amber-100 text-amber-900' },
  { key: 'help', label: 'How to help', tone: 'bg-green-100 text-green-800' },
] as const

const FINE_TUNING_FRAMES = MOMENTS.map((moment): Frame<{ field: number; typed: string }>[] => [
  { state: { field: 0, typed: '' }, hold: 600 },
  ...MOMENT_PARTS.flatMap(({ key }, field) => [
    ...typeText(moment[key], (typed) => ({ field, typed })),
    { state: { field, typed: moment[key] }, hold: 600 },
  ]),
  { state: { field: MOMENT_PARTS.length, typed: '' }, hold: 0 },
])

function TeachingExample({ moment, finished, onPick, onSave }: { moment: number; finished: boolean; onPick: (moment: number) => void; onSave: () => void }) {
  const { ref, state } = useDemoPlayer(FINE_TUNING_FRAMES[moment], { finished })
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col gap-3 p-3.5 sm:gap-2.5 sm:px-6 sm:py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm font-bold text-slate-900">Teach it a moment</div>
        <div role="group" aria-label="What the student is like" className="flex gap-1">
          {MOMENTS.map(({ situation }, index) => (
            <button
              key={situation}
              type="button"
              onClick={() => onPick(index)}
              aria-pressed={index === moment}
              className={`${pressable} rounded-full border px-2.5 py-1.5 text-[11px] font-medium sm:py-1 sm:text-[10px] ${
                index === moment ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white hover:border-slate-500'
              }`}
            >
              {situation}
            </button>
          ))}
        </div>
      </div>
      <div className={`${card} space-y-3 p-3 sm:space-y-2.5 sm:p-3.5`}>
        {MOMENT_PARTS.map((part, index) => (
          <div key={part.key} className="flex gap-2 sm:gap-2.5">
            <span className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-semibold sm:h-5 sm:w-5 sm:text-[10px] ${part.tone}`}>
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-semibold text-slate-900 sm:text-xs">{part.label}</div>
              {/* The full text holds its place, so the card never changes size */}
              <div className="grid text-[12px] leading-[1.45] sm:text-[11px]">
                <span className="invisible [grid-area:1/1]">{MOMENTS[moment][part.key]}</span>
                <span className="[grid-area:1/1]">
                  {index < state.field ? MOMENTS[moment][part.key] : index === state.field ? state.typed : ''}
                  {index === state.field && <Caret />}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <button type="button" onClick={onSave} className={`${darkButton} ml-auto mt-auto duration-300 ${state.field === MOMENT_PARTS.length ? '' : 'opacity-60'}`}>
        Save and see the difference
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
      </button>
    </div>
  )
}

/** The same question answered before and after the teacher's example. */
function Difference({ moment, onBack, onNext }: { moment: number; onBack: () => void; onNext: () => void }) {
  const { said, before, after } = MOMENTS[moment]
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-3.5 text-[12px] leading-[1.45] sm:px-6 sm:py-3 sm:text-[11px]">
      <div className="demo-send flex justify-end">
        <span className="max-w-[80%] rounded-2xl rounded-br-md bg-blue-600 px-2.5 py-1 text-white sm:px-3 sm:py-1.5">{said}</span>
      </div>
      <div className="demo-rise rounded-lg border border-slate-200 bg-slate-100 p-3" style={{ animationDelay: '350ms' }}>
        <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:mb-1 sm:text-[10px]">Before your example</div>
        {before}
      </div>
      <ArrowDown className="demo-rise mx-auto h-3 w-3 flex-shrink-0 text-slate-400 sm:h-3.5 sm:w-3.5" style={{ animationDelay: '1100ms' }} aria-hidden="true" />
      <div className={`${card} demo-rise border-green-300 p-3`} style={{ animationDelay: '1300ms' }}>
        <div className="mb-0.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-green-800 sm:mb-1 sm:text-[10px]">
          <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
          After your example
        </div>
        <div className="flex gap-2 text-slate-900 sm:gap-2.5">
          <TutorAvatar />
          <p className="flex-1">
            {after.split(' ').map((word, n) => (
              <span key={n}>
                <span className="demo-word" style={{ animationDelay: `${1600 + n * 48}ms` }}>{word}</span>{' '}
              </span>
            ))}
          </p>
        </div>
      </div>
      <div className="mt-auto flex justify-between">
        <button type="button" onClick={onBack} className={lightButton}>
          <ArrowLeft className="h-3 w-3" aria-hidden="true" />
          Your example
        </button>
        <button type="button" onClick={onNext} className={darkButton}>
          Teach another
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

function FineTuning({ room, onHome, onTab }: Nav) {
  const [moment, setMoment] = useState(0)
  const [saved, setSaved] = useState(false)
  const [written, setWritten] = useState<number[]>([])

  const pick = (next: number) => {
    setMoment(next)
    setSaved(false)
  }
  return (
    <Screen label="A teacher shows MathMentor how to help a student, and sees its answer change">
      <AppBar title={room.name} user={TEACHER} onHome={onHome} />
      <TeacherTabs active="Fine-Tuning" code={room.code} onSelect={onTab} />
      {saved ? (
        <Difference moment={moment} onBack={() => setSaved(false)} onNext={() => pick((moment + 1) % MOMENTS.length)} />
      ) : (
        <TeachingExample
          key={moment}
          moment={moment}
          finished={written.includes(moment)}
          onPick={pick}
          onSave={() => {
            setWritten([...written, moment])
            setSaved(true)
          }}
        />
      )}
    </Screen>
  )
}

/* ---------- Progress and analytics ---------- */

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

function StudentProgress({ room, student, onHome, onTab, onBack }: Nav & { student: Student; onBack: () => void }) {
  const { ref, state: filled } = useDemoPlayer(BAR_FRAMES)
  const [open, setOpen] = useState(0)
  const results = resultsFor(student, room)
  const scores = results.map((result) => result.score)
  const summary = [
    ['Average', `${averageOf(scores)}%`],
    ['Completed', `${results.length} / ${room.activities.length}`],
    ['Range', `${Math.min(...scores)}–${Math.max(...scores)}%`],
  ]
  return (
    <div ref={ref} className="h-full">
      <Screen label={`${student.name}'s scores and feedback across three calculus activities`}>
        <AppBar title={room.name} user={TEACHER} onHome={onHome} />
        <TeacherTabs active="Analytics" code={room.code} onSelect={onTab} />
        <div className="space-y-2.5 p-3.5 sm:space-y-2 sm:px-6 sm:py-3">
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to the class"
              className={`${pressable} -ml-1 flex items-center gap-1 rounded p-1 text-xs font-bold text-slate-900 hover:bg-slate-200 sm:text-base`}
            >
              <ArrowLeft className="h-3 w-3 sm:h-4 sm:w-4" aria-hidden="true" />
              {student.name}
            </button>
            <div className="flex w-full justify-between sm:w-auto sm:gap-7 sm:text-right">
              {summary.map(([label, value]) => (
                <div key={label}>
                  <div className="text-[11px] uppercase tracking-wide sm:text-[10px]">{label}</div>
                  <div className="text-sm text-slate-900 sm:text-base">{value}</div>
                </div>
              ))}
            </div>
          </div>
          {room.activities.map(({ id, title }, index) => {
            const result = results[index]
            const isOpen = index === open
            return (
              <button
                key={id}
                type="button"
                onClick={() => setOpen(isOpen ? -1 : index)}
                aria-expanded={isOpen}
                className={`${card} ${pressable} block w-full px-3 py-2.5 text-left hover:border-slate-400 active:scale-[0.99] sm:px-3.5 sm:py-2`}
              >
                <span className="mb-1 flex items-center gap-2 text-[12px] font-semibold text-slate-900 sm:text-xs">
                  <span className="min-w-0 flex-1 truncate">{title}</span>
                  {result ? `${result.score}%` : <span className="font-normal text-slate-500">Not started</span>}
                  <ChevronDown className={`h-3 w-3 text-slate-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </span>
                <Bar percent={result?.score ?? 0} filled={filled} tone="bg-blue-600" />
                {isOpen && (
                  <span className="demo-rise mt-1.5 block text-[12px] leading-[1.45] sm:text-[11px]">
                    {result?.feedback ?? 'MathMentor writes feedback here once the activity is finished.'}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </Screen>
    </div>
  )
}

type SortKey = 'name' | 'done' | 'score'

function Analytics({ room, onHome, onTab, onStudent }: Nav & { onStudent: (student: Student) => void }) {
  const { ref, state: filled } = useDemoPlayer(BAR_FRAMES)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<{ by: SortKey; up: boolean }>({ by: 'score', up: false })
  const total = room.activities.length
  const rows = STUDENTS.map((student) => {
    const results = resultsFor(student, room)
    return { student, name: student.name, done: results.length, score: averageOf(results.map((result) => result.score)) }
  })
  const [mostActive, , needsAttention] = STUDENTS
  const found = rows
    .filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => {
      const order = sort.by === 'name' ? a.name.localeCompare(b.name) : a[sort.by] - b[sort.by]
      return sort.up ? order : -order
    })

  const heading = (by: SortKey, label: string, side = '') => (
    <button
      type="button"
      onClick={() => setSort({ by, up: sort.by === by ? !sort.up : by === 'name' })}
      aria-label={`Sort by ${label.toLowerCase()}`}
      className={`${pressable} -mx-1 -my-2 flex items-center gap-0.5 rounded px-1 py-2 uppercase tracking-wide hover:text-slate-900 ${side} ${sort.by === by ? 'font-semibold text-slate-900' : ''}`}
    >
      {label}
      <ArrowDown className={`h-2.5 w-2.5 transition ${sort.by === by ? '' : 'opacity-0'} ${sort.up ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
  )
  const shortcut = (label: string, student: Student, tone: string) => (
    <button
      type="button"
      onClick={() => onStudent(student)}
      className={`${pressable} -m-1 min-w-0 rounded p-1 text-left hover:bg-slate-200`}
    >
      <span className="block text-[11px] leading-tight sm:text-[10px]">{label}</span>
      <span className={`block text-[13px] font-semibold underline decoration-slate-300 underline-offset-2 sm:text-sm ${tone}`}>{student.name}</span>
    </button>
  )
  const figure = (label: string, value: string) => (
    <div className="min-w-0">
      <div className="text-[11px] leading-tight sm:text-[10px]">{label}</div>
      <div className="text-[13px] font-semibold text-slate-900 sm:text-sm">{value}</div>
    </div>
  )

  return (
    <div ref={ref} className="h-full">
      <Screen label="Class analytics showing who is most active, who needs attention, and each student's progress and score">
        <AppBar title={room.name} user={TEACHER} onHome={onHome} />
        <TeacherTabs active="Analytics" code={room.code} onSelect={onTab} />
        <div className="space-y-3.5 p-3.5 sm:px-6 sm:py-4">
          <div className="grid grid-cols-2 gap-x-2 gap-y-3.5 sm:grid-cols-4">
            {shortcut('Most active', mostActive, 'text-slate-900')}
            {shortcut('Needs attention', needsAttention, 'text-amber-700')}
            {figure('Class average', `${averageOf(rows.map((row) => row.score))}%`)}
            {figure('Completed', `${rows.reduce((sum, row) => sum + row.done, 0)} of ${total * rows.length}`)}
          </div>
          <div className={`${fieldBox} h-9 sm:h-[30px]`}>
            <Search className="absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search students..."
              aria-label="Search students"
              autoComplete="off"
              className={`${smallField} pl-8 sm:pl-9`}
            />
          </div>
          <div className={`${card} overflow-hidden`}>
            <div className="grid grid-cols-[1.2fr_1.5fr_0.7fr_auto] items-center gap-2 border-b border-slate-200 px-2.5 py-2 text-[11px] sm:gap-3 sm:px-3.5 sm:py-1.5 sm:text-[10px]">
              {heading('name', 'Student', 'mr-auto')}
              {heading('done', 'Progress', 'mr-auto')}
              {heading('score', 'Score', 'ml-auto')}
              <span className="w-3" />
            </div>
            {found.map(({ student, name, done, score }) => (
              <button
                key={name}
                type="button"
                onClick={() => onStudent(student)}
                aria-label={`See ${name}'s progress`}
                className={`${pressable} grid w-full grid-cols-[1.2fr_1.5fr_0.7fr_auto] items-center gap-2 border-b border-slate-100 px-2.5 py-3 text-left text-[12px] last:border-0 hover:bg-slate-50 focus-visible:ring-inset active:scale-[0.99] sm:gap-3 sm:px-3.5 sm:py-2.5 sm:text-xs`}
              >
                <span className="font-medium text-slate-900">{name}</span>
                <span className="flex items-center gap-2">
                  <span className="block flex-1">
                    <Bar percent={(done / total) * 100} filled={filled} tone={done === total ? 'bg-green-600' : 'bg-amber-500'} />
                  </span>
                  {done}/{total}
                </span>
                <span className="text-right font-semibold text-slate-900">{score}%</span>
                <Eye className="h-3 w-3 text-slate-500" aria-hidden="true" />
              </button>
            ))}
            {found.length === 0 && <div className="py-3 text-center text-[12px] sm:text-xs">No students found</div>}
          </div>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- The app ---------- */

type TeacherScreen = 'classrooms' | 'create' | 'edit' | 'activities' | 'fine-tuning' | 'progress' | 'analytics'

const TAB_SCREENS: Record<TeacherTab, TeacherScreen> = {
  Activities: 'activities',
  'Fine-Tuning': 'fine-tuning',
  Analytics: 'analytics',
}

export default function TeacherDemo({ start }: { start: TeacherScreen }) {
  const { ref, screen, moved, go } = useScreens(start)
  const [rooms, setRooms] = useState(ROOMS)
  const [code, setCode] = useState(ROOMS[0].code)
  const [deleted, setDeleted] = useState<string[]>([])
  const [added, setAdded] = useState<string | null>(null)
  const [editing, setEditing] = useState({ id: ROOMS[0].activities[0].id, justCreated: false })
  const [student, setStudent] = useState(STUDENTS[0])

  const room = rooms.find((other) => other.code === code) ?? rooms[0]
  const nav: Nav = { room, onHome: () => go('classrooms'), onTab: (tab) => go(TAB_SCREENS[tab]) }

  const change = (id: string, changes: Partial<Activity>) =>
    setRooms(rooms.map((other) => ({ ...other, activities: other.activities.map((activity) => (activity.id === id ? { ...activity, ...changes } : activity)) })))

  const create = (level: string) => {
    const { id } = room.activities[0]
    change(id, { level })
    setDeleted(deleted.filter((other) => other !== id))
    setAdded(id)
    setEditing({ id, justCreated: true })
    go('edit')
  }
  const openStudent = (next: Student) => {
    setStudent(next)
    go('progress')
  }

  return (
    <div ref={ref} tabIndex={-1} className="h-full focus:outline-none">
      {screen === 'classrooms' && (
        <Classrooms
          created={moved}
          onHome={nav.onHome}
          onOpen={(next) => {
            setCode(next.code)
            go('activities')
          }}
        />
      )}
      {screen === 'create' && <CreateActivity room={ROOMS.find((other) => other.code === code) ?? ROOMS[0]} onHome={nav.onHome} onCreate={create} />}
      {screen === 'edit' && (
        <EditActivity
          room={room}
          activity={room.activities.find(({ id }) => id === editing.id) ?? room.activities[0]}
          justCreated={editing.justCreated}
          onHome={nav.onHome}
          onSave={(title, plan) => {
            change(editing.id, { title, plan })
            go('activities')
          }}
        />
      )}
      {screen === 'activities' && (
        <Activities
          {...nav}
          activities={room.activities.filter(({ id }) => !deleted.includes(id))}
          added={added}
          onCreate={() => go('create')}
          onEdit={({ id }) => {
            setEditing({ id, justCreated: false })
            go('edit')
          }}
          onDelete={({ id }) => setDeleted([...deleted, id])}
        />
      )}
      {screen === 'fine-tuning' && <FineTuning {...nav} />}
      {screen === 'analytics' && <Analytics {...nav} onStudent={openStudent} />}
      {screen === 'progress' && <StudentProgress key={student.name} {...nav} student={student} onBack={() => go('analytics')} />}
    </div>
  )
}
