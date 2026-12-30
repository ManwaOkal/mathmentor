'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Mail, MessageCircle, Plus, School as SchoolIcon, X } from 'lucide-react'
import { copyText, countOf } from '@/lib/school'
import { AppBar, card, Caret, darkButton, fieldBox, lightButton, pressable, Screen, smallField, TEACHER, useScreens } from './demoUi'
import { typeText, useDemoPlayer, type Frame } from './useDemoPlayer'

/**
 * The school demo: a small working copy of the page where a school's
 * administrators run it, and of what their teachers and students see. Each device
 * opens on its own screen, and the buttons lead to the others. Everyone is made up.
 */

const SCHOOL = 'Sunrise High School'
const ADMIN = 'Mrs. Wanjiru'
const NEW_TEACHER = 'Mr. Kamau'
const OTHER_TEACHER = 'Mr. Otieno'
const NEW_CLASS = 'Precalculus'
const STUDENT = 'Amina'
const SCHOOL_CODE = '3D91BE'

interface Class {
  name: string
  teacher: string
  students: number
}

interface School {
  /** Everyone at the school, with whether they run it */
  staff: { name: string; admin: boolean }[]
  /** Invited, but not in yet */
  invites: string[]
  classes: Class[]
}

type SchoolScreen = 'invites' | 'join' | 'students' | 'school'

/** The school as it is by the time each device picks up the story. */
function schoolAt(start: SchoolScreen): School {
  const joined = start === 'students' || start === 'school'
  return {
    staff: [{ name: ADMIN, admin: true }, { name: TEACHER, admin: false }, ...(joined ? [{ name: NEW_TEACHER, admin: false }] : [])],
    invites: start === 'join' ? [NEW_TEACHER, OTHER_TEACHER] : [OTHER_TEACHER],
    classes: [
      { name: 'Calculus A', teacher: TEACHER, students: 32 },
      { name: 'Calculus B', teacher: TEACHER, students: 34 },
      { name: 'Trigonometry', teacher: ADMIN, students: 30 },
      ...(joined ? [{ name: NEW_CLASS, teacher: NEW_TEACHER, students: 28 }] : []),
    ],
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
}

const INVITE_FRAMES = writeExample(NEW_TEACHER)
const CHANNELS = [
  { name: 'WhatsApp', Icon: MessageCircle },
  { name: 'Email', Icon: Mail },
]

function Invites({ school, plays, onHome, onInvite, onCancel, onOpen }: Nav & { onInvite: (name: string) => void; onCancel: (name: string) => void; onOpen: (name: string) => void }) {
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
        <AppBar title={SCHOOL} user={ADMIN} onHome={onHome} />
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
  /** The class they make once they are in */
  room: string
  step: 'form' | 'email' | 'join' | 'joined' | 'made'
}

/** Their name's last word, as an address at example.com. */
const addressOf = (name: string) => `${name.split(' ').pop()!.toLowerCase().replace(/[^a-z]/g, '') || 'teacher'}@example.com`

function writeJoining(name: string): Frame<Joining>[] {
  const email = addressOf(name)
  const password = '•'.repeat(10)
  const form: Joining = { email: '', password: '', pressed: false, room: '', step: 'form' }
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
    { state: { ...form, step: 'joined' }, hold: 1300 },
    ...typeText(NEW_CLASS, (room) => ({ ...form, room, step: 'joined' as const })),
    { state: { ...form, room: NEW_CLASS, step: 'joined' }, hold: 600 },
    { state: { ...form, room: NEW_CLASS, step: 'joined', pressed: true }, hold: 200 },
    { state: { ...form, room: NEW_CLASS, step: 'made' }, hold: 0 },
  ]
}

function Tick() {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-700 text-white">
      <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
    </span>
  )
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

function Join({ name, onJoin, onMake, onHome, onDone }: { name: string; onJoin: (name: string) => void; onMake: (name: string) => void; onHome: () => void; onDone: () => void }) {
  const [frames] = useState(() => writeJoining(name))
  const { ref, state, skipTo } = useDemoPlayer(frames)
  const { email, password, pressed, room, step } = state
  const tell = useRef({ onJoin, onMake })
  tell.current = { onJoin, onMake }
  const made = step === 'made'
  const joined = step === 'joined' || made

  useEffect(() => {
    if (joined) tell.current.onJoin(name)
  }, [joined, name])

  useEffect(() => {
    if (made) tell.current.onMake(name)
  }, [made, name])

  return (
    <div ref={ref} className="h-full">
      <Screen label="A teacher opens the link, creates an account, joins the school and makes a class">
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
            ) : step === 'joined' ? (
              <div className="space-y-3 sm:space-y-2.5">
                <div className="text-center">
                  <div className="text-base font-bold text-slate-900 sm:text-sm">Welcome, {name}</div>
                  <div className="text-[12px] sm:text-[11px]">Make your first class</div>
                </div>
                <JoinLine label="Class name" value={room} active={!pressed} />
                <button type="button" onClick={() => skipTo((next) => next.step === 'made')} className={`${darkButton} w-full justify-center ${pressed ? 'scale-95' : ''}`}>
                  Create Class
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-3 text-center text-[12px] sm:text-[11px]">
                <Tick />
                <div className="text-base font-bold text-slate-900 sm:text-sm">{NEW_CLASS} is ready</div>
                <p>Students at {SCHOOL} can join it now</p>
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

/* ---------- What a student sees ---------- */

interface Entering {
  code: string
  pressed: boolean
  step: 'code' | 'pick'
  /** The class being picked */
  picking: boolean
  picked: boolean
}

const PICKED = 'Calculus A'
const ENTERING: Entering = { code: '', pressed: false, step: 'code', picking: false, picked: false }
const ENTER_FRAMES: Frame<Entering>[] = [
  { state: ENTERING, hold: 900 },
  // Codes are read off a board, so they are typed more slowly than sentences
  ...typeText(SCHOOL_CODE, (code) => ({ ...ENTERING, code })).map((frame) => ({ ...frame, hold: frame.hold + 130 })),
  { state: { ...ENTERING, code: SCHOOL_CODE }, hold: 450 },
  { state: { ...ENTERING, code: SCHOOL_CODE, pressed: true }, hold: 200 },
  { state: { ...ENTERING, code: SCHOOL_CODE, step: 'pick' }, hold: 1700 },
  { state: { ...ENTERING, code: SCHOOL_CODE, step: 'pick', picking: true }, hold: 250 },
  { state: { ...ENTERING, code: SCHOOL_CODE, step: 'pick', picked: true }, hold: 0 },
]

function Student({ school, onHome, onPick, onDone }: { school: School; onHome: () => void; onPick: (name: string) => void; onDone: () => void }) {
  // The class a visitor picked before the demo did
  const [own, setOwn] = useState<string | null>(null)
  const { ref, state, skipTo } = useDemoPlayer(ENTER_FRAMES, { paused: own !== null })
  const { code, pressed, step, picking } = state
  const picked = own ?? (state.picked ? PICKED : null)
  const pick = useRef(onPick)
  pick.current = onPick

  useEffect(() => {
    if (picked) pick.current(picked)
  }, [picked])

  return (
    <div ref={ref} className="h-full">
      <Screen label="A student enters the school's code and picks a class">
        <AppBar user={STUDENT} onHome={onHome} />
        <div className="flex min-h-0 flex-1 items-center justify-center p-4">
          <div key={picked ? 'in' : step} aria-live="polite" className={`${card} ${step === 'code' ? '' : 'demo-rise'} flex max-h-full w-full max-w-[300px] flex-col p-4`}>
            {picked ? (
              <div className="flex flex-col items-center gap-2 py-3 text-center text-[12px] sm:text-[11px]">
                <Tick />
                <div className="text-base font-bold text-slate-900 sm:text-sm">You&apos;re in {picked}</div>
                <p>{school.classes.find((row) => row.name === picked)?.teacher}&apos;s lessons are waiting for you</p>
                <button type="button" onClick={onDone} className={`${darkButton} mt-1`}>
                  <SchoolIcon className="h-3 w-3" aria-hidden="true" />
                  See the school&apos;s side
                </button>
              </div>
            ) : step === 'code' ? (
              <div className="flex flex-col items-center gap-3 py-2 text-center">
                <div>
                  <div className="text-base font-bold text-slate-900 sm:text-sm">Join a Class</div>
                  <div className="text-[12px] sm:text-[11px]">Enter the code from your school</div>
                </div>
                <div className="flex h-11 w-full items-center justify-center rounded-md border-2 border-blue-400 bg-white font-mono text-lg tracking-[0.25em]">
                  {code ? <span className="text-slate-900">{code}</span> : <span className="text-slate-500">ABC123</span>}
                  {code && code !== SCHOOL_CODE && <Caret />}
                </div>
                <button type="button" onClick={() => skipTo((next) => next.step === 'pick')} className={`${darkButton} w-full justify-center ${pressed ? 'scale-95' : ''}`}>
                  Continue
                </button>
              </div>
            ) : (
              <>
                <div className="text-sm font-bold text-slate-900">{SCHOOL}</div>
                <div className="mb-2 text-[12px] sm:text-[11px]">Pick your class</div>
                <ul className="min-h-0 divide-y divide-slate-200 overflow-y-auto rounded-md border border-slate-200">
                  {[...school.classes].sort((one, other) => one.name.localeCompare(other.name)).map((row) => (
                    <li key={row.name} className="flex items-center gap-2 px-2.5 py-1.5 text-[12px] sm:text-[11px]">
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="truncate font-semibold text-slate-900">{row.name}</div>
                        <div className="truncate">{row.teacher}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOwn(row.name)}
                        aria-label={`Join ${row.name}`}
                        className={`${darkButton} !py-1.5 sm:!py-1 ${picking && row.name === PICKED ? 'scale-90 !bg-slate-600' : ''}`}
                      >
                        Join
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- The whole school ---------- */

const ROLE_FRAMES: Frame<{ open: boolean; pressed: boolean; done: boolean }>[] = [
  { state: { open: false, pressed: false, done: false }, hold: 1600 },
  { state: { open: true, pressed: false, done: false }, hold: 1300 },
  { state: { open: true, pressed: true, done: false }, hold: 220 },
  { state: { open: false, pressed: false, done: true }, hold: 0 },
]

// Small enough for a pair to share a line on a phone
const staffButton = '!px-2.5 !py-1.5 !text-[11px] sm:!py-1'

interface OverviewProps extends Nav {
  onInvite: () => void
  onStudent: () => void
  onCopy: () => void
  onRole: (name: string, admin: boolean) => void
  onRemove: (name: string) => void
}

function Overview({ school, plays, onHome, onInvite, onStudent, onCopy, onRole, onRemove }: OverviewProps) {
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

  return (
    <div ref={ref} className="h-full">
      <Screen label="A school administrator sees how many students the school has, its student code and who teaches what">
        <AppBar title={SCHOOL} user={ADMIN} onHome={onHome} />
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-3 sm:px-5 sm:py-3.5">
          <div className={`${card} flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2`}>
            <div className="text-[12px] leading-tight sm:text-[11px]">
              <div className="text-xl font-bold leading-none text-slate-900">{school.classes.reduce((sum, { students }) => sum + students, 0)}</div>
              students
            </div>
            <div className="border-l border-slate-200 pl-4 text-[12px] leading-tight sm:text-[11px]">
              Student code
              <div className="font-mono text-sm font-semibold tracking-widest text-slate-900">{SCHOOL_CODE}</div>
            </div>
            <div className="flex flex-1 flex-wrap gap-1.5 sm:justify-end">
              <button type="button" onClick={onCopy} className={`${lightButton} ${staffButton}`}>
                <Copy className="h-3 w-3" aria-hidden="true" />
                Copy code
              </button>
              <button type="button" onClick={onStudent} className={`${lightButton} ${staffButton}`}>Try it as a student</button>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">Who teaches what</span>
            <button type="button" onClick={onInvite} className={`${lightButton} ${staffButton}`}>
              <Plus className="h-3 w-3" aria-hidden="true" />
              Invite a teacher
            </button>
          </div>
          <ul className={`${card} min-h-0 divide-y divide-slate-100 overflow-y-auto`}>
            {school.staff.map(({ name, admin }) => {
              const taught = school.classes.filter(({ teacher }) => teacher === name)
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
                        {taught.length ? taught.map((row) => (
                          <span key={row.name} className="mr-3 inline-block"><span className="text-slate-900">{row.name}</span> {countOf(row.students, 'student', 'students')}</span>
                        )) : 'No classes yet'}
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
            {school.invites.map((name) => (
              <li key={name} className="flex items-center gap-2 px-3 py-2 text-[12px] sm:text-[11px]">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-slate-900">{name}</div>
                  <div className="text-[11px] sm:text-[10px]">Not joined yet</div>
                </div>
                <button type="button" onClick={onInvite} aria-label={`Send ${name} the link`} className={`${lightButton} ${staffButton}`}>Send link</button>
              </li>
            ))}
          </ul>
        </div>
      </Screen>
    </div>
  )
}

/* ---------- The app ---------- */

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
  const nav = { school, plays: !moved, onHome: () => move('school') }

  const invite = (name: string) => {
    if (school.staff.some((person) => person.name === name)) return setSaid(`${name} already teaches here.`)
    setSchool((now) => ({ ...now, invites: [name, ...now.invites.filter((other) => other !== name)] }))
  }

  const join = (name: string) =>
    setSchool((now) => ({
      ...now,
      invites: now.invites.filter((other) => other !== name),
      staff: now.staff.some((person) => person.name === name) ? now.staff : [...now.staff, { name, admin: false }],
    }))

  const makeClass = (teacher: string) =>
    setSchool((now) => ({ ...now, classes: [...now.classes.filter((row) => row.name !== NEW_CLASS), { name: NEW_CLASS, teacher, students: 0 }] }))

  const addStudent = (name: string) =>
    setSchool((now) => ({ ...now, classes: now.classes.map((row) => (row.name === name ? { ...row, students: row.students + 1 } : row)) }))

  const setRole = (name: string, admin: boolean) => {
    setSchool((now) => ({ ...now, staff: now.staff.map((person) => (person.name === name ? { ...person, admin } : person)) }))
    setSaid(admin ? `${name} can now run the school too.` : `${name} is no longer an administrator.`)
  }

  const remove = (name: string) => {
    setSchool((now) => ({ ...now, staff: now.staff.filter((person) => person.name !== name), classes: now.classes.filter((row) => row.teacher !== name) }))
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
          onJoin={join}
          onMake={makeClass}
          onHome={nav.onHome}
          onDone={() => move('school')}
        />
      )}
      {screen === 'students' && <Student school={school} onHome={nav.onHome} onPick={addStudent} onDone={() => move('school')} />}
      {screen === 'school' && (
        <Overview
          {...nav}
          onInvite={() => move('invites')}
          onStudent={() => move('students')}
          onCopy={() => copyText(SCHOOL_CODE, () => setSaid('Code copied.'))}
          onRole={setRole}
          onRemove={remove}
        />
      )}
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
