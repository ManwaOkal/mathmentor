'use client'

import { useId, useState } from 'react'
import { inputClass } from '@/components/AccountForm'
import { plainButton, solidButton } from './InviteList'
import { api } from '@/lib/api'
import { SchoolClass, SchoolGrade, SchoolPerson, countOf } from '@/lib/school'

const darkButton = 'px-5 py-2.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium min-h-[44px]'

type Change = (request: () => Promise<unknown>, done: string) => Promise<boolean>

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
  const [name, setName] = useState('')

  const add = async (event: React.FormEvent) => {
    event.preventDefault()
    const grade = name.trim()
    if (!grade) return
    if (await change(() => api.createGrade(grade), `${grade} added. Now list its classes.`)) setName('')
  }

  return (
    <section aria-labelledby={id} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <h2 id={id} className="text-lg font-semibold text-slate-900">Grades and classes</h2>
      <p className="mt-1 text-sm text-slate-600">List the classes in each grade, then choose who teaches each one. Students join with the class code.</p>
      <form onSubmit={add} className="mt-4 flex flex-col sm:flex-row gap-3">
        <label htmlFor={`${id}-name`} className="sr-only">Grade</label>
        <input id={`${id}-name`} type="text" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="off" placeholder="Grade 9 or Form 2" className={`${inputClass} sm:flex-1`} />
        <button type="submit" disabled={busy} className={darkButton}>Add Grade</button>
      </form>

      {grades.length > 0 && (
        <ul className="mt-6 space-y-4">
          {[...grades].sort(byName).map((grade) => (
            <GradeCard key={grade.grade_id} grade={grade} people={people} busy={busy} change={change} />
          ))}
        </ul>
      )}
    </section>
  )
}

function GradeCard({ grade, people, busy, change }: { grade: SchoolGrade; people: SchoolPerson[]; busy: boolean; change: Change }) {
  const id = useId()
  const [typed, setTyped] = useState('')

  const add = async (event: React.FormEvent) => {
    event.preventDefault()
    const names = typed.split(',').map((name) => name.trim()).filter(Boolean)
    if (!names.length) return
    if (await change(() => api.createClasses(grade.grade_id, names), names.length === 1 ? `${names[0]} added to ${grade.name}.` : `${names.length} classes added to ${grade.name}.`)) setTyped('')
  }

  return (
    <li className="border border-slate-200 rounded-lg">
      <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 rounded-t-lg border-b border-slate-200">
        <h3 className="flex-1 min-w-0 font-semibold text-slate-900 [overflow-wrap:anywhere]">
          {grade.name} <span className="ml-1 text-sm font-normal text-slate-500">{countOf(grade.classes.length, 'class', 'classes')}</span>
        </h3>
        {grade.classes.length === 0 && (
          <button type="button" disabled={busy} onClick={() => change(() => api.deleteGrade(grade.grade_id), `${grade.name} has been deleted.`)} aria-label={`Delete ${grade.name}`} className={`${plainButton} bg-white`}>
            Delete
          </button>
        )}
      </div>
      <ul className="divide-y divide-slate-100 px-4">
        {[...grade.classes].sort(byName).map((row) => (
          <ClassRow key={row.class_id} row={row} people={people} busy={busy} change={change} />
        ))}
      </ul>
      <form onSubmit={add} className={`flex gap-2 p-4 ${grade.classes.length ? 'border-t border-slate-100' : ''}`}>
        <label htmlFor={id} className="sr-only">Classes to add to {grade.name}</label>
        <input id={id} type="text" value={typed} onChange={(e) => setTyped(e.target.value)} required autoComplete="off" placeholder="Add classes, such as 9A, 9B, 9C" className={`${inputClass} flex-1 min-w-0`} />
        <button type="submit" disabled={busy} aria-label={`Add classes to ${grade.name}`} className={`${plainButton} px-4`}>Add</button>
      </form>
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
