'use client'

import { useId, useState } from 'react'
import { Plus } from 'lucide-react'
import { inputClass } from '@/components/AccountForm'
import GradePicker from './GradePicker'
import { plainButton, solidButton } from './InviteList'
import { api } from '@/lib/api'
import { nextClass, splitNames } from '@/lib/gradeNames'
import { Change, SchoolClass, SchoolGrade, SchoolPerson, countOf } from '@/lib/school'

interface GradeListProps {
  grades: SchoolGrade[]
  people: SchoolPerson[]
  busy: boolean
  change: Change
}

// "Grade 9" comes before "Grade 10"
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true })

/** The school's grades, the classes in each one, and who teaches them. */
export default function GradeList({ grades, people, busy, change }: GradeListProps) {
  const id = useId()
  const [adding, setAdding] = useState(false)
  const empty = grades.length === 0

  return (
    <section aria-labelledby={id} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={id} className="text-lg font-semibold text-slate-900">Grades and classes</h2>
          <p className="mt-1 text-sm text-slate-600">{empty ? 'Tap what your school has. You can change it later.' : 'Choose who teaches each class. Students join with its code.'}</p>
        </div>
        {!empty && !adding && (
          <button type="button" disabled={busy} onClick={() => setAdding(true)} className={`${plainButton} inline-flex flex-shrink-0 items-center gap-1.5`}>
            <Plus className="h-4 w-4" />
            Add Grades
          </button>
        )}
      </div>

      {(empty || adding) && (
        <GradePicker taken={grades.map((grade) => grade.name)} busy={busy} change={change} onClose={empty ? undefined : () => setAdding(false)} />
      )}

      {!empty && (
        <ul className="mt-6 space-y-4">
          {[...grades].sort(byName).map((grade) => (
            <GradeCard key={grade.grade_id} grade={grade} people={people} busy={busy} change={change} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** Takes a grade off the list, with its classes. The server refuses once a class is in use. */
async function deleteGrade(grade: SchoolGrade) {
  for (const { class_id } of grade.classes) await api.deleteClass(class_id)
  await api.deleteGrade(grade.grade_id)
}

function GradeCard({ grade, people, busy, change }: { grade: SchoolGrade; people: SchoolPerson[]; busy: boolean; change: Change }) {
  const id = useId()
  const [typed, setTyped] = useState<string | null>(null)
  const next = nextClass(grade.name, grade.classes.map((row) => row.name))
  const typing = typed !== null || !next

  const add = (names: string[]) =>
    change(() => api.createClasses(grade.grade_id, names), names.length === 1 ? `${names[0]} added to ${grade.name}.` : `${names.length} classes added to ${grade.name}.`)

  const addTyped = async (event: React.FormEvent) => {
    event.preventDefault()
    const names = splitNames(typed ?? '')
    if (names.length && (await add(names))) setTyped(null)
  }

  return (
    <li className="border border-slate-200 rounded-lg">
      <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 rounded-t-lg border-b border-slate-200">
        <h3 className="flex-1 min-w-0 font-semibold text-slate-900 [overflow-wrap:anywhere]">
          {grade.name} <span className="ml-1 text-sm font-normal text-slate-600">{countOf(grade.classes.length, 'class', 'classes')}</span>
        </h3>
        {/* A class has a code once it has had a teacher */}
        {grade.classes.every((row) => !row.join_code) && (
          <button type="button" disabled={busy} onClick={() => change(() => deleteGrade(grade), `${grade.name} has been deleted.`)} aria-label={`Delete ${grade.name}`} className={`${plainButton} bg-white`}>
            Delete
          </button>
        )}
      </div>
      <ul className="divide-y divide-slate-100 px-4">
        {[...grade.classes].sort(byName).map((row) => (
          <ClassRow key={row.class_id} row={row} people={people} busy={busy} change={change} />
        ))}
      </ul>
      <div className={`px-4 py-3 ${grade.classes.length ? 'border-t border-slate-100' : ''}`}>
        {typing ? (
          <form onSubmit={addTyped} className="flex gap-2">
            <label htmlFor={id} className="sr-only">Classes to add to {grade.name}</label>
            <input id={id} type="text" autoFocus={typed !== null} value={typed ?? ''} onChange={(e) => setTyped(e.target.value)} required maxLength={200} autoComplete="off" placeholder="Class name" className={`${inputClass} flex-1 min-w-0`} />
            <button type="submit" disabled={busy} aria-label={`Add classes to ${grade.name}`} className={`${plainButton} px-4`}>Add</button>
            {next && <button type="button" onClick={() => setTyped(null)} className={plainButton}>Cancel</button>}
          </form>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" disabled={busy} onClick={() => add([next])} className={`${plainButton} inline-flex items-center gap-1.5`}>
              <Plus className="h-4 w-4" />
              Add {next}
            </button>
            <button type="button" onClick={() => setTyped('')} aria-label={`Add a class with another name to ${grade.name}`} className="py-2 text-sm font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900">
              Another name
            </button>
          </div>
        )}
      </div>
    </li>
  )
}

function ClassRow({ row, people, busy, change }: { row: SchoolClass; people: SchoolPerson[]; busy: boolean; change: Change }) {
  const id = useId()
  // Someone new has been chosen for a class that already has a teacher
  const [next, setNext] = useState<SchoolPerson | null>(null)
  const teacher = people.find((person) => person.user_id === row.teacher_id)

  const give = async (person: SchoolPerson) => {
    await change(() => api.setClassTeacher(row.class_id, person.user_id), `${person.name} now teaches ${row.name}.`)
    setNext(null)
  }

  const choose = (userId: string) => {
    const person = people.find((one) => one.user_id === userId)
    if (!person || person === teacher) return
    if (row.join_code) setNext(person)
    else give(person)
  }

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex-1 min-w-[8rem]">
          <div className="font-medium text-slate-900 [overflow-wrap:anywhere]">{row.name}</div>
          <div className="text-sm text-slate-500">
            {row.join_code ? (
              <>Code <span className="font-mono text-slate-700">{row.join_code}</span>, {countOf(row.students, 'student', 'students')}</>
            ) : (
              'Choose a teacher to get its code'
            )}
          </div>
          {row.teacher_left && <div className="text-sm text-amber-800">Its teacher has left the school</div>}
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <label htmlFor={id} className="sr-only">Teacher for {row.name}</label>
          <select
            id={id}
            value={next?.user_id ?? row.teacher_id ?? ''}
            disabled={busy}
            onChange={(event) => choose(event.target.value)}
            className="flex-1 min-w-0 sm:w-52 sm:flex-none px-3 py-2 min-h-[40px] text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50"
          >
            <option value="" disabled>Choose a teacher</option>
            {people.map((person) => <option key={person.user_id} value={person.user_id}>{person.name}</option>)}
          </select>
          {row.students === 0 && (
            <button type="button" disabled={busy} onClick={() => change(() => api.deleteClass(row.class_id), `${row.name} has been deleted.`)} aria-label={`Delete ${row.name}`} className={plainButton}>
              Delete
            </button>
          )}
        </div>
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
