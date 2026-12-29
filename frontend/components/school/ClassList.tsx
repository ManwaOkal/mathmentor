'use client'

import { useId, useState } from 'react'
import { Copy, Plus } from 'lucide-react'
import GradePicker from './GradePicker'
import { plainButton, solidButton } from './InviteList'
import { api } from '@/lib/api'
import { byGrade, byName, nextClass, splitNames } from '@/lib/gradeNames'
import { AdminSchool, Change, SchoolClass, SchoolGrade, SchoolPerson, copyText, countOf } from '@/lib/school'

interface ClassListProps {
  mine: AdminSchool
  busy: boolean
  change: Change
  /** Shows a short message, such as that a code was copied */
  say: (message: string) => void
}

type Shared = Pick<ClassListProps, 'mine' | 'busy' | 'change' | 'say'>

const panel = 'bg-white border border-slate-200 rounded-xl'
const columns = 'sm:grid sm:grid-cols-[minmax(0,1fr)_14rem_10rem_4.5rem] sm:items-center sm:gap-x-4'

/** Every class at the school, with who teaches it and the code its students join with. */
export default function ClassList(props: ClassListProps) {
  const { mine, busy, change, say } = props
  const id = useId()
  const [adding, setAdding] = useState(false)
  const grades = [...mine.grades].sort(byGrade)
  const classes = grades.flatMap((grade) => [...grade.classes].sort(byName))
  const waiting = classes.filter((row) => !row.teacher_id && !row.invite_id).length
  const coded = classes.filter((row) => row.join_code)
  const empty = grades.length === 0

  const copyCodes = () =>
    copyText(
      `Join your math class at ${window.location.origin} with its code:\n\n${coded.map((row) => `${row.name}: ${row.join_code}`).join('\n')}`,
      () => say('Codes copied. Send them to your students.')
    )

  if (empty || adding) {
    return (
      <section aria-labelledby={id} className={`${panel} p-5 sm:p-6`}>
        <h2 id={id} className="mb-5 text-lg font-semibold text-slate-900">{empty ? 'Add your classes' : 'Add more classes'}</h2>
        <GradePicker taken={grades.map((grade) => grade.name)} busy={busy} change={change} onClose={empty ? undefined : () => setAdding(false)} />
      </section>
    )
  }

  return (
    <section aria-label="Classes">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-slate-600">
          {!classes.length ? 'Press Edit to add classes to a grade.' : waiting ? `${countOf(waiting, 'class needs', 'classes need')} a teacher.` : 'Every class has a teacher.'}
        </p>
        <div className="flex gap-2">
          {coded.length > 0 && (
            <button type="button" onClick={copyCodes} className={`${plainButton} bg-white inline-flex items-center gap-1.5`}>
              <Copy className="h-4 w-4" />
              Copy All Codes
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => setAdding(true)} className={`${plainButton} bg-white inline-flex items-center gap-1.5`}>
            <Plus className="h-4 w-4" />
            Add Grades
          </button>
        </div>
      </div>
      <div className={`${panel} overflow-hidden`}>
        <div aria-hidden="true" className={`hidden ${columns} px-6 py-3 text-sm text-slate-600`}>
          <span>Class</span>
          <span>Math teacher</span>
          <span>Student code</span>
          <span className="text-right">Students</span>
        </div>
        {grades.map((grade) => <Grade key={grade.grade_id} grade={grade} {...props} />)}
      </div>
    </section>
  )
}

function Grade({ grade, ...shared }: Shared & { grade: SchoolGrade }) {
  const [editing, setEditing] = useState(false)
  const classes = [...grade.classes].sort(byName)
  return (
    <div className="border-t border-slate-200 first:border-t-0">
      <div className="flex items-center justify-between gap-3 bg-slate-100 px-4 py-1.5 sm:px-6">
        <h3 className="min-w-0 font-semibold text-slate-900 [overflow-wrap:anywhere]">{grade.name}</h3>
        <button
          type="button"
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
          aria-label={editing ? `Finish editing ${grade.name}` : `Edit ${grade.name}`}
          className="-mr-2 px-2 py-2 text-sm font-medium text-slate-700 underline-offset-2 hover:text-slate-900 hover:underline"
        >
          {editing ? 'Done' : 'Edit'}
        </button>
      </div>
      {editing ? (
        <EditGrade grade={grade} classes={classes} busy={shared.busy} change={shared.change} />
      ) : (
        <ul className="divide-y divide-slate-100">
          {classes.map((row) => <ClassRow key={row.class_id} row={row} {...shared} />)}
        </ul>
      )}
    </div>
  )
}

/** Who teaches a class. People who haven't joined yet can be chosen too, and get it when they do. */
function ClassRow({ row, mine, busy, change, say }: Shared & { row: SchoolClass }) {
  const id = useId()
  const { people, invites } = mine
  // Someone new has been chosen for a class that already has a teacher
  const [next, setNext] = useState<SchoolPerson | null>(null)
  const teacher = people.find((person) => person.user_id === row.teacher_id)
  const students = countOf(row.students, 'student', 'students')

  const give = async (person: SchoolPerson) => {
    await change(() => api.setClassTeacher(row.class_id, { user_id: person.user_id }), `${person.name} now teaches ${row.name}.`)
    setNext(null)
  }

  const choose = (chosen: string) => {
    const invite = invites.find((one) => one.invite_id === chosen)
    if (invite) return change(() => api.setClassTeacher(row.class_id, { invite_id: chosen }), `${row.name} will be ${invite.name}'s when they join.`)
    const person = people.find((one) => one.user_id === chosen)
    if (!person || person === teacher) return
    if (row.join_code) setNext(person)
    else give(person)
  }

  return (
    <li className="px-4 py-3 sm:px-6 sm:py-2.5">
      <div className={`grid grid-cols-[minmax(0,1fr)_11rem] items-center gap-x-3 ${columns}`}>
        <div className="font-medium text-slate-900 [overflow-wrap:anywhere]">{row.name}</div>
        <div className="row-span-2 sm:row-span-1">
          <label htmlFor={id} className="sr-only">Math teacher for {row.name}</label>
          <select
            id={id}
            value={next?.user_id ?? row.teacher_id ?? row.invite_id ?? ''}
            disabled={busy}
            onChange={(event) => choose(event.target.value)}
            className={`w-full px-3 py-2 min-h-[44px] sm:min-h-[40px] text-base sm:text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50 ${row.teacher_id || row.invite_id ? 'border-slate-200 text-slate-900' : 'border-slate-400 text-slate-700'}`}
          >
            <option value="" disabled>Choose a teacher</option>
            {people.map((person) => <option key={person.user_id} value={person.user_id}>{person.name}</option>)}
            {!row.join_code && invites.length > 0 && (
              <optgroup label="Invited, not joined yet">
                {invites.map((invite) => <option key={invite.invite_id} value={invite.invite_id}>{invite.name}</option>)}
              </optgroup>
            )}
          </select>
        </div>
        <div className="text-sm text-slate-600">
          {row.join_code ? (
            <button type="button" onClick={() => copyText(row.join_code!, () => say(`Code for ${row.name} copied.`))} aria-label={`Copy the code for ${row.name}, ${row.join_code}`} className="-mx-1.5 inline-flex items-center gap-1.5 rounded px-1.5 py-1 font-mono text-slate-900 hover:bg-slate-100">
              {row.join_code}
              <Copy className="h-3.5 w-3.5 text-slate-500" />
            </button>
          ) : (
            row.invite_id ? 'When they join' : <span className="hidden sm:inline"><span aria-hidden="true">–</span><span className="sr-only">No code yet</span></span>
          )}
          {row.teacher_left && <div className="text-amber-800">Its teacher has left</div>}
          {row.students > 0 && <div className="sm:hidden">{students}</div>}
        </div>
        <div className="hidden text-right text-sm text-slate-900 sm:block"><span aria-hidden="true">{row.students}</span><span className="sr-only">{students}</span></div>
      </div>
      {next && (
        <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">
          <p>
            Give {row.name} to {next.name}? Its students, lessons and notes move too, and {teacher ? teacher.name : 'its last teacher'} won&apos;t see the class any more.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} onClick={() => give(next)} className={solidButton}>Change Teacher</button>
            <button type="button" disabled={busy} onClick={() => setNext(null)} className={`${plainButton} bg-white`}>Keep</button>
          </div>
        </div>
      )}
    </li>
  )
}

/** Takes a grade off the list, with its classes. The server refuses once a class is in use. */
async function deleteGrade(grade: SchoolGrade) {
  for (const { class_id } of grade.classes) await api.deleteClass(class_id)
  await api.deleteGrade(grade.grade_id)
}

function EditGrade({ grade, classes, busy, change }: { grade: SchoolGrade; classes: SchoolClass[]; busy: boolean; change: Change }) {
  const id = useId()
  const [typed, setTyped] = useState('')
  const next = nextClass(grade.name, classes.map((row) => row.name))

  const add = (names: string[]) =>
    change(() => api.createClasses(grade.grade_id, names), names.length === 1 ? `${names[0]} added to ${grade.name}.` : `${names.length} classes added to ${grade.name}.`)

  const addTyped = async (event: React.FormEvent) => {
    event.preventDefault()
    const names = splitNames(typed)
    if (names.length && (await add(names))) setTyped('')
  }

  return (
    <div className="px-4 py-4 sm:px-6">
      <ul className="flex flex-wrap gap-2">
        {classes.map((row) => (
          <li key={row.class_id} className="flex min-h-[44px] items-center gap-3 rounded-lg border border-slate-200 pl-4 pr-1.5">
            <span className="font-medium text-slate-900 [overflow-wrap:anywhere]">{row.name}</span>
            {row.students ? (
              <span className="pr-2.5 text-sm text-slate-600">{countOf(row.students, 'student', 'students')}</span>
            ) : (
              <button type="button" disabled={busy} onClick={() => change(() => api.deleteClass(row.class_id), `${row.name} has been deleted.`)} aria-label={`Delete ${row.name}`} className="rounded px-2.5 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">
                Delete
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {next && (
          <button type="button" disabled={busy} onClick={() => add([next])} className={`${solidButton} inline-flex min-h-[44px] items-center gap-1.5`}>
            <Plus className="h-4 w-4" />
            Add {next}
          </button>
        )}
        <form onSubmit={addTyped} className="flex min-w-0 flex-1 basis-60 gap-2 sm:max-w-xs">
          <label htmlFor={id} className="sr-only">Another class name for {grade.name}</label>
          <input id={id} type="text" value={typed} onChange={(event) => setTyped(event.target.value)} required maxLength={200} autoComplete="off" placeholder={next ? 'Or type a name' : 'Class name'} className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 sm:text-sm" />
          <button type="submit" disabled={busy} aria-label={`Add the typed classes to ${grade.name}`} className={plainButton}>Add</button>
        </form>
        {/* A class has a code once it has had a teacher */}
        {classes.every((row) => !row.join_code) && (
          <button type="button" disabled={busy} onClick={() => change(() => deleteGrade(grade), `${grade.name} has been deleted.`)} className="py-2 text-sm font-medium text-red-700 underline-offset-2 hover:underline disabled:opacity-50 sm:ml-auto">
            Delete {grade.name}
          </button>
        )}
      </div>
    </div>
  )
}
