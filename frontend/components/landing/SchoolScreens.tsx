'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Mail, MessageCircle, Minus, Plus, School as SchoolIcon, X } from 'lucide-react'
import { CLASS_COUNTS, MOST_CLASSES, byGrade, className, gradeChoices, lettersFor, nextClass } from '@/lib/gradeNames'
import { countOf } from '@/lib/school'
import { AppBar, card, Caret, darkButton, DemoTabs, fieldBox, lightButton, pressable, Screen, smallField, TEACHER, useScreens } from './demoUi'
import { typeText, useDemoPlayer, type Frame } from './useDemoPlayer'

/**
 * The school demo: a small working copy of the page where a school's
 * administrators run it, and of what their teachers see. Each device opens on
 * its own screen, and the buttons lead to the others. Everyone is made up.
 */

const SCHOOL = 'Sunrise High School'
const ADMIN = 'Mrs. Wanjiru'
const NEW_TEACHER = 'Mr. Kamau'
const OTHER_TEACHER = 'Mr. Otieno'
const NEW_CLASSES = ['12A', '12B', '12C']
const CODES = ['7C4E9A', '3D91BE', 'A05F27', 'E8B346', '64CD1F', 'F2097B']

interface Class {
  name: string
  /** Someone at the school, or someone invited who hasn't joined yet */
  teacher: string | null
  /** Comes with the class's first teacher, once they have joined */
  code: string | null
  students: number
}

interface Grade {
  name: string
  classes: Class[]
}

interface School {
  /** Everyone at the school, with whether they run it */
  staff: { name: string; admin: boolean }[]
  /** Invited, but not in yet */
  invites: string[]
  grades: Grade[]
}

type SchoolScreen = 'classes' | 'invites' | 'assign' | 'join' | 'teachers'
type SchoolTab = 'Classes' | 'Teachers'
const TABS: SchoolTab[] = ['Classes', 'Teachers']
const TAB_SCREENS: Record<SchoolTab, SchoolScreen> = { Classes: 'classes', Teachers: 'teachers' }

const emptyClass = (name: string): Class => ({ name, teacher: null, code: null, students: 0 })

/** The school as it is by the time each device picks up the story. */
function schoolAt(start: SchoolScreen): School {
  const taught = (name: string, teacher: string, code: string | null, students: number): Class => ({ name, teacher, code, students })
  const grade11 = ['11A', '11B', '11C']
  const classes: Record<SchoolScreen, [Class[], Class[]] | null> = {
    classes: null,
    invites: [grade11.map(emptyClass), NEW_CLASSES.map(emptyClass)],
    assign: [[taught('11A', TEACHER, '2B8F1D', 0), taught('11B', ADMIN, '9E60C3', 0), taught('11C', NEW_TEACHER, null, 0)], NEW_CLASSES.map(emptyClass)],
    join: [
      [taught('11A', TEACHER, '2B8F1D', 0), taught('11B', ADMIN, '9E60C3', 0), taught('11C', NEW_TEACHER, null, 0)],
      [taught('12A', TEACHER, '7C4E9A', 0), taught('12B', NEW_TEACHER, null, 0), emptyClass('12C')],
    ],
    teachers: [
      [taught('11A', TEACHER, '2B8F1D', 32), taught('11B', ADMIN, '9E60C3', 30), taught('11C', NEW_TEACHER, '5B7A0D', 28)],
      [taught('12A', TEACHER, '7C4E9A', 34), taught('12B', NEW_TEACHER, '3D91BE', 29), taught('12C', OTHER_TEACHER, null, 0)],
    ],
  }
  const listed = classes[start]
  return {
    staff: [{ name: ADMIN, admin: true }, { name: TEACHER, admin: false }, ...(start === 'teachers' ? [{ name: NEW_TEACHER, admin: false }] : [])],
    invites: start === 'join' || start === 'assign' ? [NEW_TEACHER, OTHER_TEACHER] : [OTHER_TEACHER],
    grades: listed ? [{ name: 'Grade 11', classes: listed[0] }, { name: 'Grade 12', classes: listed[1] }] : [],
  }
}

/* ---------- A field that shows how it is used ---------- */

interface Example {
  text: string
  pressed: boolean
  sent: boolean
}

/** Types `text` into a field, then presses its button. */
const writeExample = (text: string): Frame<Example>[] => [
  { state: { text: '', pressed: false, sent: false }, hold: 1000 },
  ...typeText(text, (typed) => ({ text: typed, pressed: false, sent: false })),
  { state: { text, pressed: false, sent: false }, hold: 500 },
  { state: { text, pressed: true, sent: false }, hold: 200 },
  { state: { text: '', pressed: false, sent: true }, hold: 0 },
]

/** Plays an example until a visitor takes over the field. It is theirs from then on. */
function useExample(frames: Frame<Example>[], plays: boolean, onSend: (text: string) => void) {
  const [own, setOwn] = useState<string | null>(null)
  const { ref, state } = useDemoPlayer(frames, { finished: !plays, paused: own !== null })
  const send = useRef(onSend)
  send.current = onSend
  const { text: whole } = frames[frames.length - 2].state
  const sent = plays && own === null && state.sent

  useEffect(() => {
    if (sent) send.current(whole)
  }, [sent, whole])

  const text = own ?? state.text
  return {
    ref,
    text,
    typing: plays && own === null && !state.sent,
    pressed: own === null && state.pressed,
    onType: setOwn,
    onSubmit: (event: React.FormEvent) => {
      event.preventDefault()
      if (!text.trim()) return
      send.current(text.trim())
      setOwn('')
    },
  }
}

function ExampleField({ example, label, hint }: { example: ReturnType<typeof useExample>; label: string; hint: string }) {
  const { text, typing, onType } = example
  return (
    <div className={`${fieldBox} h-9 min-w-0 flex-1 sm:h-[30px] ${typing ? 'ring-2 ring-blue-100' : ''}`}>
      <input
        type="text"
        value={text}
        maxLength={40}
        onFocus={() => onType(text)}
        onChange={(event) => onType(event.target.value)}
        placeholder={typing ? '' : hint}
        aria-label={label}
        autoComplete="off"
        className={`${smallField} px-3`}
      />
      {/* The same words again, unseen, to put the caret after them */}
      {typing && (
        <span aria-hidden="true" className={`${smallField} pointer-events-none flex items-center whitespace-pre px-3 !text-transparent`}>
          {text}
          <Caret />
        </span>
      )}
    </div>
  )
}

/* ---------- Invite a teacher ---------- */

interface Nav {
  school: School
  /** Off once a visitor has moved between screens */
  plays: boolean
  onHome: () => void
  onTab: (tab: SchoolTab) => void
}

function SchoolBar({ active, onHome, onTab }: { active: SchoolTab } & Pick<Nav, 'onHome' | 'onTab'>) {
  return (
    <>
      <AppBar title={SCHOOL} user={ADMIN} onHome={onHome} />
      <DemoTabs tabs={TABS} active={active} onSelect={onTab} />
    </>
  )
}

const INVITE_FRAMES = writeExample(NEW_TEACHER)
const CHANNELS = [
  { name: 'WhatsApp', Icon: MessageCircle },
  { name: 'Email', Icon: Mail },
]

function Invites({ school, plays, onInvite, onCancel, onOpen, ...nav }: Nav & { onInvite: (name: string) => void; onCancel: (name: string) => void; onOpen: (name: string) => void }) {
  const [chosen, setChosen] = useState<string | null>(null)
  const [channel, setChannel] = useState('WhatsApp')
  const example = useExample(INVITE_FRAMES, plays, (name) => {
    onInvite(name)
    setChosen(name)
  })
  const shown = school.invites.find((name) => name === chosen) ?? school.invites[0]
  const link = (
    <button type="button" onClick={() => onOpen(shown)} className={`${pressable} rounded text-left font-medium text-blue-700 underline hover:text-blue-900`}>
      mathmentor.academy/school/join
    </button>
  )

  return (
    <div ref={example.ref} className="h-full">
      <Screen label="A school administrator invites a teacher, and sees the message the teacher gets">
        <SchoolBar active="Teachers" {...nav} />
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-3.5 sm:grid sm:grid-cols-[1.2fr_1fr] sm:gap-5 sm:p-5">
          <div className="flex min-h-0 min-w-0 flex-col gap-2.5">
            <div>
              <div className="text-sm font-bold text-slate-900">Invite a teacher</div>
              <div className="text-[12px] sm:text-[11px]">You&apos;ll get a link to send them. It works once, for 14 days.</div>
            </div>
            <form onSubmit={example.onSubmit} className="flex gap-2">
              <ExampleField example={example} label="Teacher's name" hint="Teacher's name" />
              <button type="submit" className={`${darkButton} ${example.pressed ? 'scale-95' : ''}`}>Create Invite</button>
            </form>
            <div className="text-[12px] font-semibold text-slate-900 sm:text-[11px]">Waiting to join</div>
            <ul className="-m-1 max-h-[104px] min-h-0 space-y-1.5 overflow-y-auto p-1 sm:max-h-none">
              {school.invites.map((name) => (
                <li key={name} className={`${card} demo-rise flex items-center ${name === shown ? '!border-slate-900' : ''}`}>
                  <button
                    type="button"
                    onClick={() => setChosen(name)}
                    aria-pressed={name === shown}
                    className={`${pressable} min-w-0 flex-1 truncate rounded-md px-3 py-2 text-left text-[12px] font-medium text-slate-900 active:scale-[0.99] sm:text-[11px]`}
                  >
                    {name}
                  </button>
                  <button type="button" onClick={() => onCancel(name)} aria-label={`Cancel invite for ${name}`} className={`${pressable} mr-1 rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900`}>
                    <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
                  </button>
                </li>
              ))}
              {school.invites.length === 0 && <li className="text-[12px] text-slate-600 sm:text-[11px]">Nobody right now</li>}
            </ul>
          </div>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
            <div role="group" aria-label="Send the link by" className="flex gap-1.5">
              {CHANNELS.map(({ name, Icon }) => (
                <button key={name} type="button" onClick={() => setChannel(name)} aria-pressed={channel === name} className={`${channel === name ? darkButton : lightButton} flex-1 justify-center`}>
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  {name}
                </button>
              ))}
            </div>
            <div className={`flex min-h-0 flex-1 flex-col justify-end overflow-hidden rounded-lg p-2.5 transition-colors ${channel === 'Email' ? 'bg-slate-200/70' : 'bg-emerald-50'}`}>
              {!shown ? (
                <p className="m-auto text-center text-[12px] text-slate-600 sm:text-[11px]">Invite someone to see their message</p>
              ) : channel === 'Email' ? (
                <div key={`${shown} email`} className="demo-send my-auto rounded-md bg-white p-2.5 text-[12px] leading-[1.45] text-slate-900 shadow-sm sm:text-[11px]">
                  <div className="mb-1.5 border-b border-slate-200 pb-1.5 font-semibold">Join {SCHOOL} on MathMentor</div>
                  Hello {shown}, join {SCHOOL} on MathMentor as a teacher: {link}
                </div>
              ) : (
                <div key={`${shown} chat`} className="demo-send ml-3 rounded-lg rounded-br-none bg-emerald-200 p-2.5 text-[12px] leading-[1.45] text-slate-900 shadow-sm sm:text-[11px]">
                  Hello {shown}, join {SCHOOL} on MathMentor as a teacher: {link}
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-600 sm:text-[10px]">{shown ? `Press the link to join as ${shown}.` : '\u200b'}</p>
          </div>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- What the teacher sees ---------- */

interface Joining {
  email: string
  password: string
  pressed: boolean
  step: 'form' | 'email' | 'join' | 'joined'
}

/** Their name's last word, as an address at example.com. */
const addressOf = (name: string) => `${name.split(' ').pop()!.toLowerCase().replace(/[^a-z]/g, '') || 'teacher'}@example.com`

function writeJoining(name: string): Frame<Joining>[] {
  const email = addressOf(name)
  const password = '•'.repeat(10)
  const form: Joining = { email: '', password: '', pressed: false, step: 'form' }
  return [
    { state: form, hold: 900 },
    ...typeText(email, (typed) => ({ ...form, email: typed })),
    { state: { ...form, email }, hold: 350 },
    ...typeText(password, (typed) => ({ ...form, email, password: typed })),
    { state: { ...form, email, password }, hold: 500 },
    { state: { ...form, email, password, pressed: true }, hold: 200 },
    { state: { ...form, email, password, step: 'email' }, hold: 2400 },
    { state: { ...form, email, password, step: 'join' }, hold: 1900 },
    { state: { ...form, email, password, step: 'join', pressed: true }, hold: 200 },
    { state: { ...form, email, password, step: 'joined' }, hold: 0 },
  ]
}

function JoinLine({ label, value, active }: { label: string; value: string; active?: boolean }) {
  return (
    <div>
      <div className="mb-0.5 text-[12px] font-medium text-slate-900 sm:text-[11px]">{label}</div>
      <div className={`h-8 truncate rounded-md border bg-white px-2.5 py-1.5 text-[12px] text-slate-900 sm:h-[26px] sm:px-2 sm:py-1 sm:text-[11px] ${active ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-300'}`}>
        {value}
        {active && <Caret />}
      </div>
    </div>
  )
}

function Join({ name, classes, onJoin, onHome, onDone }: { name: string; classes: string[]; onJoin: (name: string) => void; onHome: () => void; onDone: () => void }) {
  const [frames] = useState(() => writeJoining(name))
  const { ref, state, skipTo } = useDemoPlayer(frames)
  const { email, password, pressed, step } = state
  const join = useRef(onJoin)
  join.current = onJoin
  const joined = step === 'joined'

  useEffect(() => {
    if (joined) join.current(name)
  }, [joined, name])

  return (
    <div ref={ref} className="h-full">
      <Screen label="A teacher opens the link, creates an account and joins the school">
        <AppBar title="MathMentor" user={joined ? name : undefined} onHome={onHome} />
        <div className="flex min-h-0 flex-1 items-center justify-center p-4">
          <div key={step} aria-live="polite" className={`${card} ${step === 'form' ? '' : 'demo-rise'} w-full max-w-[290px] p-4 sm:px-5`}>
            {step === 'form' ? (
              <div className="space-y-2.5 sm:space-y-2">
                <div className="text-center">
                  <div className="text-base font-bold text-slate-900 sm:text-sm">Join {SCHOOL}</div>
                  <div className="text-[12px] sm:text-[11px]">Create your teacher account</div>
                </div>
                <JoinLine label="Name" value={name} />
                <JoinLine label="Email" value={email} active={!password && email !== addressOf(name)} />
                <JoinLine label="Password" value={password} active={!!password && !pressed} />
                <button type="button" onClick={() => skipTo((next) => next.step === 'email')} className={`${darkButton} w-full justify-center ${pressed ? 'scale-95' : ''}`}>
                  Create Account
                </button>
              </div>
            ) : step === 'email' ? (
              <div className="flex flex-col items-center gap-2 py-3 text-center text-[12px] sm:text-[11px]">
                <Mail className="h-7 w-7 text-blue-600" aria-hidden="true" />
                <div className="text-base font-bold text-slate-900 sm:text-sm">Check your email</div>
                <p>
                  We sent a link to <strong className="font-semibold text-slate-900">{email}</strong>. Open it to finish creating your account.
                </p>
                <button type="button" onClick={() => skipTo((next) => next.step === 'join')} className={`${darkButton} mt-1`}>Open the link</button>
              </div>
            ) : step === 'join' ? (
              <div className="flex flex-col items-center gap-2 py-3 text-center text-[12px] sm:text-[11px]">
                <SchoolIcon className="h-7 w-7 text-blue-600" aria-hidden="true" />
                <div className="text-base font-bold text-slate-900 sm:text-sm">Join {SCHOOL}</div>
                <p>You&apos;ll be able to make classes and lessons for your students</p>
                <button type="button" onClick={() => skipTo((next) => next.step === 'joined')} className={`${darkButton} mt-1 ${pressed ? 'scale-95' : ''}`}>
                  Join as a Teacher
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-3 text-center text-[12px] sm:text-[11px]">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-600 text-white">
                  <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
                </span>
                <div className="text-base font-bold text-slate-900 sm:text-sm">Welcome, {name}</div>
                <p>{classes.length ? 'Your classes are ready:' : `You teach at ${SCHOOL} now. Your classes will show here.`}</p>
                {classes.length > 0 && (
                  <ul className="flex flex-wrap justify-center gap-1.5">
                    {classes.map((row) => <li key={row} className="rounded-md bg-slate-100 px-2.5 py-1 font-semibold text-slate-900">{row}</li>)}
                  </ul>
                )}
                <button type="button" onClick={onDone} className={`${darkButton} mt-1`}>
                  <SchoolIcon className="h-3 w-3" aria-hidden="true" />
                  Back to the school&apos;s side
                </button>
              </div>
            )}
          </div>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- Grades, classes and who teaches them ---------- */

interface Setup {
  picked: string[]
  count: number
  /** Grades with more or fewer classes than the rest */
  counts: Record<string, number>
}

const BOTH: Setup = { picked: ['Grade 11', 'Grade 12'], count: 3, counts: {} }
const SETUP_FRAMES: Frame<Setup & { pressed: boolean; sent: boolean }>[] = [
  { state: { picked: [], count: 1, counts: {}, pressed: false, sent: false }, hold: 1300 },
  { state: { picked: ['Grade 11'], count: 1, counts: {}, pressed: false, sent: false }, hold: 700 },
  { state: { ...BOTH, count: 1, pressed: false, sent: false }, hold: 1100 },
  { state: { ...BOTH, pressed: false, sent: false }, hold: 1700 },
  { state: { ...BOTH, pressed: true, sent: false }, hold: 200 },
  { state: { ...BOTH, pressed: false, sent: true }, hold: 0 },
]

/** Adds grades and their classes together. Plays an example until a visitor picks something. */
function AddGrades({ taken, plays, onAdd, onClose }: { taken: string[]; plays: boolean; onAdd: (grades: Grade[]) => void; onClose?: () => void }) {
  const [own, setOwn] = useState<Setup | null>(plays ? null : { picked: [], count: 1, counts: {} })
  const { ref, state } = useDemoPlayer(SETUP_FRAMES, { paused: own !== null })
  const { picked, count, counts } = own ?? state
  const sent = own === null && state.sent

  const choices = gradeChoices(taken)
  const grades: Grade[] = choices
    .flatMap((set) => set.names)
    .filter((name) => picked.includes(name))
    .map((name) => ({ name, classes: lettersFor(counts[name] ?? count).map((letter) => emptyClass(className(name, letter))) }))
  const total = grades.reduce((sum, { classes }) => sum + classes.length, 0)
  const send = useRef(() => {})
  send.current = () => onAdd(grades)

  useEffect(() => {
    if (sent) send.current()
  }, [sent])

  const chip = (on: boolean) => `${on ? darkButton : lightButton} justify-center !px-2.5`
  const resize = (name: string, size: number) => setOwn({ picked, count, counts: { ...counts, [name]: size } })
  const question = 'text-[12px] font-semibold text-slate-900 sm:text-[11px]'

  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="space-y-1.5">
        <div className={question}>Which grades do you have?</div>
        {choices.map(({ label, names }) => (
          <div key={label} role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
            <span className="w-full text-[11px] text-slate-600 sm:w-20">{label}</span>
            {names.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={picked.includes(name)}
                onClick={() => setOwn({ count, counts, picked: picked.includes(name) ? picked.filter((one) => one !== name) : [...picked, name] })}
                className={chip(picked.includes(name))}
              >
                {name}
              </button>
            ))}
          </div>
        ))}
      </div>
      {total > 0 && (
        <div className="demo-rise grid gap-2.5 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-5">
          <div role="group" aria-label="Classes in each grade" className="space-y-1.5">
            <div className={question}>How many classes in each grade?</div>
            <div className="grid grid-cols-8 gap-1 sm:grid-cols-4">
              {CLASS_COUNTS.map((number) => (
                <button key={number} type="button" aria-pressed={number === count} onClick={() => setOwn({ picked, count: number, counts: {} })} className={`${chip(number === count)} !px-0 sm:min-w-[36px]`}>
                  {number}
                </button>
              ))}
            </div>
          </div>
          <ul aria-label="The classes you'll get" className={`${card} divide-y divide-slate-100 self-start px-2.5 text-[12px] sm:max-h-[84px] sm:overflow-y-auto sm:text-[11px]`}>
            {grades.map(({ name, classes }) => (
              <li key={name} className="flex items-center gap-2 py-1">
                <span className="min-w-0 flex-1">
                  <span className="mr-2 font-semibold text-slate-900">{name}</span>
                  {classes.map((row) => row.name).join(', ')}
                </span>
                {[-1, 1].map((step) => {
                  const Icon = step < 0 ? Minus : Plus
                  return (
                    <button
                      key={step}
                      type="button"
                      disabled={step < 0 ? classes.length === 1 : classes.length === MOST_CLASSES}
                      onClick={() => resize(name, classes.length + step)}
                      aria-label={step < 0 ? `One class fewer in ${name}` : `One more class in ${name}`}
                      className={`${pressable} flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md border border-slate-300 text-slate-700 hover:border-slate-500 disabled:opacity-40 sm:h-[22px] sm:w-[22px]`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )
                })}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-auto flex items-center gap-2">
        <button
          type="button"
          disabled={!total}
          onClick={() => onAdd(grades)}
          className={`${darkButton} disabled:cursor-not-allowed disabled:opacity-60 ${own === null && state.pressed ? 'scale-95' : ''}`}
        >
          {total ? `Add ${countOf(total, 'Class', 'Classes')}` : 'Add Classes'}
        </button>
        {onClose && <button type="button" onClick={onClose} className={lightButton}>Cancel</button>}
      </div>
    </div>
  )
}

/** How many of the new classes have a teacher, and the one being given one. */
const ASSIGN_FRAMES: Frame<{ given: number; choosing: string | null }>[] = [
  { state: { given: 0, choosing: null }, hold: 1300 },
  { state: { given: 0, choosing: NEW_CLASSES[0] }, hold: 800 },
  { state: { given: 1, choosing: null }, hold: 900 },
  { state: { given: 1, choosing: NEW_CLASSES[1] }, hold: 800 },
  { state: { given: 2, choosing: null }, hold: 0 },
]
const ASSIGNED = [TEACHER, NEW_TEACHER]

type Give = (name: string, teacher: string) => void

function Classes({ school, plays, start, onAdd, onAddGrades, onDelete, onGive, ...nav }: Nav & { start: 'classes' | 'assign'; onAdd: (grade: string, name: string) => void; onAddGrades: (grades: Grade[]) => void; onDelete: (name: string) => void; onGive: Give }) {
  const [touched, setTouched] = useState(false)
  const [adding, setAdding] = useState(false)
  const empty = school.grades.length === 0
  const assigning = plays && start === 'assign'
  const { ref, state } = useDemoPlayer(ASSIGN_FRAMES, { finished: !assigning, paused: touched })
  const give = useRef(onGive)
  give.current = onGive

  useEffect(() => {
    if (assigning) ASSIGNED.slice(0, state.given).forEach((teacher, index) => give.current(NEW_CLASSES[index], teacher))
  }, [assigning, state.given])

  return (
    <div ref={ref} className="h-full">
      <Screen label="A school administrator picks the school's grades, and chooses who teaches each class">
        <SchoolBar active="Classes" {...nav} />
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 px-3 py-3 sm:px-4">
          <div className="flex items-center justify-between gap-2">
            <div className="whitespace-nowrap text-[13px] font-bold text-slate-900 sm:text-sm">{empty ? 'Add your classes' : adding ? 'Add more classes' : 'Grades and classes'}</div>
            {!empty && !adding && (
              <button
                type="button"
                onClick={() => {
                  setTouched(true)
                  setAdding(true)
                }}
                className={`${lightButton} !py-1.5 sm:!py-1`}
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Add Grades
              </button>
            )}
          </div>
          {empty || adding ? (
            <AddGrades
              taken={school.grades.map((grade) => grade.name)}
              plays={plays && start === 'classes' && empty}
              onAdd={(grades) => {
                onAddGrades(grades)
                setAdding(false)
              }}
              onClose={empty ? undefined : () => setAdding(false)}
            />
          ) : (
            <div className="-m-1 grid min-h-0 flex-1 auto-rows-max content-start gap-2.5 overflow-y-auto p-1 sm:grid-cols-2 sm:gap-3">
              {school.grades.map((grade) => (
                <GradeCard
                  key={grade.name}
                  grade={grade}
                  staff={school.staff.map(({ name }) => name)}
                  invited={school.invites}
                  choosing={touched ? null : state.choosing}
                  onAdd={(name) => onAdd(grade.name, name)}
                  onDelete={onDelete}
                  onGive={(name, teacher) => {
                    setTouched(true)
                    onGive(name, teacher)
                  }}
                  onTouch={() => setTouched(true)}
                />
              ))}
            </div>
          )}
        </div>
      </Screen>
    </div>
  )
}

interface GradeCardProps {
  grade: Grade
  staff: string[]
  /** People who haven't joined yet */
  invited: string[]
  choosing: string | null
  onAdd: (name: string) => void
  onDelete: (name: string) => void
  onGive: Give
  onTouch: () => void
}

function GradeCard({ grade, staff, invited, choosing, onAdd, onDelete, onGive, onTouch }: GradeCardProps) {
  const [editing, setEditing] = useState(false)
  const next = nextClass(grade.name, grade.classes.map((row) => row.name))
  return (
    <div className={`${card} demo-rise self-start overflow-hidden`}>
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 pl-2.5 pr-1 text-[12px] font-semibold text-slate-900 sm:text-[11px]">
        {grade.name}
        <button
          type="button"
          aria-expanded={editing}
          aria-label={editing ? `Finish editing ${grade.name}` : `Edit ${grade.name}`}
          onClick={() => {
            onTouch()
            setEditing(!editing)
          }}
          className={`${pressable} rounded px-1.5 py-1.5 font-medium text-slate-700 hover:text-slate-900 hover:underline sm:py-1`}
        >
          {editing ? 'Done' : 'Edit'}
        </button>
      </div>
      <ul className="divide-y divide-slate-100">
        {grade.classes.map((row, index) =>
          editing ? (
            <li key={row.name} className="flex h-[42px] items-center justify-between px-2.5 text-[12px] sm:h-[38px] sm:text-[11px]">
              <span className="font-semibold text-slate-900">{row.name}</span>
              {row.students ? (
                countOf(row.students, 'student', 'students')
              ) : (
                <button type="button" onClick={() => onDelete(row.name)} aria-label={`Delete ${row.name}`} className={`${pressable} rounded px-2 py-1 font-medium text-red-700 hover:bg-red-50`}>
                  Delete
                </button>
              )}
            </li>
          ) : (
            <ClassRow key={row.name} row={row} index={index} staff={staff} invited={invited} choosing={choosing === row.name} onGive={onGive} onTouch={onTouch} />
          )
        )}
      </ul>
      {editing && next && (
        <button
          type="button"
          onClick={() => onAdd(next)}
          className={`${pressable} flex w-full items-center gap-1 border-t border-slate-100 px-2.5 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-inset active:scale-[0.99] sm:py-1.5 sm:text-[11px]`}
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          Add {next}
        </button>
      )}
    </div>
  )
}

function ClassRow({ row, index, staff, invited, choosing, onGive, onTouch }: { row: Class; index: number; staff: string[]; invited: string[]; choosing: boolean; onGive: Give; onTouch: () => void }) {
  // Someone new has been chosen for a class that already has a teacher
  const [next, setNext] = useState<string | null>(null)

  const choose = (teacher: string) => {
    onTouch()
    if (teacher === row.teacher) setNext(null)
    else if (row.code) setNext(teacher)
    else onGive(row.name, teacher)
  }

  return (
    <li className="demo-rise px-2.5 py-1.5 text-[12px] sm:text-[11px]" style={{ animationDelay: `${index * 90}ms` }}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate font-semibold text-slate-900">{row.name}</div>
          {row.code ? (
            <div key={row.code} className={`demo-rise truncate text-[11px] sm:text-[10px] ${row.teacher ? '' : 'text-amber-800'}`}>
              {row.teacher ? <>Code <span className="font-mono text-slate-900">{row.code}</span></> : 'Its teacher has left'}
            </div>
          ) : (
            <div className="truncate text-[11px] text-slate-600 sm:text-[10px]">{row.teacher ? 'Not joined yet' : 'No teacher yet'}</div>
          )}
        </div>
        <div className={`${fieldBox} h-7 w-[132px] flex-shrink-0 transition-shadow sm:h-[26px] sm:w-[112px] ${choosing ? '!border-blue-400 ring-2 ring-blue-100' : ''}`}>
          <select
            value={next ?? row.teacher ?? ''}
            onFocus={onTouch}
            onChange={(event) => choose(event.target.value)}
            aria-label={`Teacher for ${row.name}`}
            className={`${smallField} cursor-pointer appearance-none border-0 pl-2.5 pr-7`}
          >
            <option value="" disabled>Choose teacher</option>
            {staff.map((name) => <option key={name} value={name}>{name}</option>)}
            {!row.code && invited.length > 0 && (
              <optgroup label="Invited, not joined yet">
                {invited.map((name) => <option key={name} value={name}>{name}</option>)}
              </optgroup>
            )}
          </select>
          <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-600" aria-hidden="true" />
        </div>
      </div>
      {next && (
        <div className="demo-rise mt-1.5 rounded-md border border-amber-200 bg-amber-50 p-2 text-amber-900">
          Give {row.name} to {next}? Its students and lessons move too, and {row.teacher ?? 'its last teacher'} won&apos;t see it any more.
          <div className="mt-1.5 flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                onGive(row.name, next)
                setNext(null)
              }}
              className={`${darkButton} !py-1.5 sm:!py-1`}
            >
              Change Teacher
            </button>
            <button type="button" onClick={() => setNext(null)} className={`${lightButton} !py-1.5 sm:!py-1`}>Keep</button>
          </div>
        </div>
      )}
    </li>
  )
}

/* ---------- The teachers ---------- */

const ROLE_FRAMES: Frame<{ open: boolean; pressed: boolean; done: boolean }>[] = [
  { state: { open: false, pressed: false, done: false }, hold: 1600 },
  { state: { open: true, pressed: false, done: false }, hold: 1300 },
  { state: { open: true, pressed: true, done: false }, hold: 220 },
  { state: { open: false, pressed: false, done: true }, hold: 0 },
]

// Small enough for a pair to share a line on a phone
const staffButton = '!px-2.5 !py-1.5 !text-[11px] sm:!py-1'

interface TeachersProps extends Nav {
  onInvite: () => void
  onRole: (name: string, admin: boolean) => void
  onRemove: (name: string) => void
}

function Teachers({ school, plays, onInvite, onRole, onRemove, ...nav }: TeachersProps) {
  // Whose buttons are showing, once a visitor has chosen
  const [own, setOwn] = useState<{ name: string | null; removing?: boolean } | null>(null)
  const { ref, state } = useDemoPlayer(ROLE_FRAMES, { finished: !plays, paused: own !== null })
  const open = own ?? { name: plays && state.open ? TEACHER : null }
  const setRole = useRef(onRole)
  setRole.current = onRole
  const promoted = plays && own === null && state.done

  useEffect(() => {
    if (promoted) setRole.current(TEACHER, true)
  }, [promoted])

  const classes = school.grades.flatMap((grade) => grade.classes)
  return (
    <div ref={ref} className="h-full">
      <Screen label="A school administrator sees every teacher, and chooses who helps to run the school">
        <SchoolBar active="Teachers" {...nav} />
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">At your school</span>
            <button type="button" onClick={onInvite} className={`${lightButton} !py-1.5 sm:!py-1`}>
              <Plus className="h-3 w-3" aria-hidden="true" />
              Invite a Teacher
            </button>
          </div>
          <ul className={`${card} min-h-0 divide-y divide-slate-100 overflow-y-auto`}>
            {school.staff.map(({ name, admin }) => {
              const taught = classes.filter(({ teacher }) => teacher === name)
              return (
                <li key={name} className="demo-rise px-3 py-2 text-[12px] sm:text-[11px]">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-slate-900">{name}</span>
                        {name === ADMIN && <span className="text-slate-600">(you)</span>}
                        {admin && <span className="demo-rise rounded bg-blue-100 px-1.5 py-px text-[11px] font-medium text-blue-800 sm:text-[10px]">Administrator</span>}
                      </div>
                      <div className="text-[11px] sm:text-[10px]">
                        {taught.length ? `Teaches ${taught.map((row) => row.name).join(', ')}. ${countOf(taught.reduce((sum, { students }) => sum + students, 0), 'student', 'students')}.` : 'No classes yet'}
                      </div>
                    </div>
                    {name !== ADMIN && (
                      <button
                        type="button"
                        aria-expanded={open.name === name}
                        aria-label={open.name === name ? `Close ${name}` : `Manage ${name}`}
                        onClick={() => setOwn({ name: open.name === name ? null : name })}
                        className={`${lightButton} ${staffButton}`}
                      >
                        {open.name === name ? 'Close' : 'Manage'}
                      </button>
                    )}
                  </div>
                  {open.name === name && !open.removing && (
                    <div className="demo-rise mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setOwn({ name: null })
                          onRole(name, !admin)
                        }}
                        className={`${lightButton} ${staffButton} ${own === null && state.pressed ? 'scale-95 !border-slate-900' : ''}`}
                      >
                        {admin ? 'Remove as administrator' : 'Make administrator'}
                      </button>
                      <button type="button" onClick={() => setOwn({ name, removing: true })} className={`${lightButton} ${staffButton} !text-red-700`}>
                        Remove from school
                      </button>
                    </div>
                  )}
                  {open.name === name && open.removing && (
                    <div className="demo-rise mt-2 rounded-md border border-red-200 bg-red-50 p-2 text-red-900">
                      Remove {name} from the school? Their classes and their students&apos; work are kept.
                      <div className="mt-1.5 flex gap-1.5">
                        <button type="button" onClick={() => onRemove(name)} className={`${darkButton} !bg-red-700 !py-1.5 hover:!bg-red-800 sm:!py-1`}>Remove</button>
                        <button type="button" onClick={() => setOwn({ name: null })} className={`${lightButton} !py-1.5 sm:!py-1`}>Keep</button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
            {school.invites.map((name) => {
              const waiting = classes.filter((row) => row.teacher === name).map((row) => row.name)
              return (
                <li key={name} className="flex items-center gap-2 px-3 py-2 text-[12px] sm:text-[11px]">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-slate-900">{name}</div>
                    <div className="text-[11px] sm:text-[10px]">Not joined yet{waiting.length > 0 && `. Will teach ${waiting.join(', ')}.`}</div>
                  </div>
                  <button type="button" onClick={onInvite} aria-label={`Send ${name} the link`} className={`${lightButton} ${staffButton}`}>Send link</button>
                </li>
              )
            })}
          </ul>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- The app ---------- */

/** Gives a code to every class whose teacher is at the school. */
function withCodes(school: School): School {
  const used = school.grades.flatMap((grade) => grade.classes.map((row) => row.code))
  // A visitor can make more classes than there are codes
  const spare = CODES.filter((code) => !used.includes(code))
  const here = (name: string | null) => school.staff.some((person) => person.name === name)
  return {
    ...school,
    grades: school.grades.map((grade) => ({ ...grade, classes: grade.classes.map((row) => (row.code || !here(row.teacher) ? row : { ...row, code: spare.shift() ?? CODES[0] })) })),
  }
}

export default function SchoolDemo({ start }: { start: SchoolScreen }) {
  const { ref, screen, moved, go } = useScreens(start)
  const [school, setSchool] = useState(() => schoolAt(start))
  const [joining, setJoining] = useState(NEW_TEACHER)
  const [said, setSaid] = useState('')

  useEffect(() => {
    if (!said) return
    const timer = setTimeout(() => setSaid(''), 3200)
    return () => clearTimeout(timer)
  }, [said])

  const move = (next: SchoolScreen) => {
    setSaid('')
    go(next)
  }
  const nav = {
    school,
    plays: !moved,
    onHome: () => move('classes'),
    onTab: (tab: SchoolTab) => move(TAB_SCREENS[tab]),
  }

  const setClasses = (change: (row: Class, grade: Grade) => Class) =>
    setSchool((now) => ({ ...now, grades: now.grades.map((grade) => ({ ...grade, classes: grade.classes.map((row) => change(row, grade)) })) }))

  const invite = (name: string) => {
    if (school.staff.some((person) => person.name === name)) return setSaid(`${name} already teaches here.`)
    setSchool((now) => ({ ...now, invites: [name, ...now.invites.filter((other) => other !== name)] }))
  }

  const free = (name: string) => setClasses((row) => (row.teacher === name && !row.code ? { ...row, teacher: null } : row))

  const join = (name: string) => {
    setSchool((now) => ({
      ...now,
      invites: now.invites.filter((other) => other !== name),
      staff: now.staff.some((person) => person.name === name) ? now.staff : [...now.staff, { name, admin: false }],
    }))
    // The classes that were waiting for them open now
    setSchool(withCodes)
  }

  const addGrades = (added: Grade[]) => {
    const rest = school.grades.filter((grade) => !added.some(({ name }) => name === grade.name))
    setSchool((now) => ({ ...now, grades: [...rest, ...added].sort(byGrade) }))
    setSaid(`${countOf(added.length, 'grade', 'grades')} and ${countOf(added.reduce((sum, { classes }) => sum + classes.length, 0), 'class', 'classes')} added.`)
  }

  const addClass = (gradeName: string, name: string) => {
    setSchool((now) => ({ ...now, grades: now.grades.map((grade) => (grade.name === gradeName ? { ...grade, classes: [...grade.classes, emptyClass(name)] } : grade)) }))
    setSaid(`${name} added to ${gradeName}.`)
  }

  const deleteClass = (name: string) => {
    setSchool((now) => ({
      ...now,
      grades: now.grades.map((grade) => ({ ...grade, classes: grade.classes.filter((row) => row.name !== name) })).filter((grade) => grade.classes.length),
    }))
    setSaid(`${name} has been deleted.`)
  }

  const giveClass: Give = (name, teacher) => {
    setClasses((row) => (row.name === name ? { ...row, teacher } : row))
    setSchool(withCodes)
    setSaid(school.staff.some((person) => person.name === teacher) ? `${teacher} now teaches ${name}.` : `${name} will be ${teacher}'s when they join.`)
  }

  const setRole = (name: string, admin: boolean) => {
    setSchool((now) => ({ ...now, staff: now.staff.map((person) => (person.name === name ? { ...person, admin } : person)) }))
    setSaid(admin ? `${name} can now run the school too.` : `${name} is no longer an administrator.`)
  }

  const remove = (name: string) => {
    setSchool((now) => ({ ...now, staff: now.staff.filter((person) => person.name !== name) }))
    setClasses((row) => (row.teacher === name ? { ...row, teacher: null } : row))
    setSaid(`${name} has been removed.`)
  }

  return (
    <div ref={ref} tabIndex={-1} className="relative h-full focus:outline-none">
      {screen === 'invites' && (
        <Invites
          {...nav}
          onInvite={invite}
          onCancel={(name) => {
            setSchool((now) => ({ ...now, invites: now.invites.filter((other) => other !== name) }))
            free(name)
            setSaid(`The invite for ${name} no longer works.`)
          }}
          onOpen={(name) => {
            setJoining(name)
            move('join')
          }}
        />
      )}
      {screen === 'join' && (
        <Join
          key={joining}
          name={joining}
          classes={school.grades.flatMap((grade) => grade.classes).filter((row) => row.teacher === joining).map((row) => row.name)}
          onJoin={join}
          onHome={nav.onHome}
          onDone={() => move('teachers')}
        />
      )}
      {(screen === 'classes' || screen === 'assign') && (
        <Classes
          {...nav}
          start={screen}
          onAdd={addClass}
          onAddGrades={addGrades}
          onDelete={deleteClass}
          onGive={giveClass}
        />
      )}
      {screen === 'teachers' && <Teachers {...nav} onInvite={() => move('invites')} onRole={setRole} onRemove={remove} />}
      <div role="status" className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
        {said && (
          <span key={said} className="demo-send flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-[12px] font-medium text-white shadow-lg sm:py-1.5 sm:text-[11px]">
            <Check className="h-3 w-3 flex-shrink-0 text-green-400" strokeWidth={3} aria-hidden="true" />
            {said}
          </span>
        )}
      </div>
    </div>
  )
}
