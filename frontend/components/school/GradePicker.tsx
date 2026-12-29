'use client'

import { useId, useState } from 'react'
import { inputClass } from '@/components/AccountForm'
import { api } from '@/lib/api'
import { CLASS_COUNTS, className, gradeChoices, lettersFor, listOf, splitNames } from '@/lib/gradeNames'
import { Change, countOf } from '@/lib/school'
import { darkButton } from './InviteList'

const chip = (on: boolean) =>
  `min-h-[44px] rounded-lg border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 ${
    on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-slate-500'
  }`
const textButton = 'py-1 text-sm font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900'

/** Adds every grade with its classes. If one can't be added, the others still are. */
async function addGrades(grades: string[], sections: string[]) {
  const results = await Promise.allSettled(
    grades.map(async (grade) => {
      const { grade_id } = await api.createGrade(grade)
      await api.createClasses(grade_id, sections.map((section) => className(grade, section)))
    })
  )
  const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected')
  if (failed) throw failed.reason
}

interface GradePickerProps {
  /** The grades the school has already */
  taken: string[]
  busy: boolean
  change: Change
  /** Closes it, once the school has grades to go back to */
  onClose?: () => void
}

/** Sets up grades and their classes together, with a few taps. */
export default function GradePicker({ taken, busy, change, onClose }: GradePickerProps) {
  const id = useId()
  const [picked, setPicked] = useState<string[]>([])
  const [other, setOther] = useState<string | null>(null)
  const [count, setCount] = useState(1)
  // Set for schools whose classes go by names, such as East and West
  const [named, setNamed] = useState<string | null>(null)

  const choices = gradeChoices(taken)
  const grades = [...choices.flat().filter((name) => picked.includes(name)), ...splitNames(other ?? '')]
  const sections = named === null ? lettersFor(count) : splitNames(named)
  const classes = grades.flatMap((grade) => sections.map((section) => className(grade, section)))

  const add = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!classes.length) return
    if (await change(() => addGrades(grades, sections), `${countOf(grades.length, 'grade', 'grades')} and ${countOf(classes.length, 'class', 'classes')} added.`)) onClose?.()
  }

  return (
    <form onSubmit={add} className="mt-5 space-y-6">
      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">Which grades do you have?</legend>
        <div className="mt-2 space-y-2">
          {choices.map((set) => (
            <div key={set[0]} className="flex flex-wrap gap-2">
              {set.map((name) => (
                <button
                  key={name}
                  type="button"
                  disabled={busy}
                  aria-pressed={picked.includes(name)}
                  onClick={() => setPicked(picked.includes(name) ? picked.filter((one) => one !== name) : [...picked, name])}
                  className={chip(picked.includes(name))}
                >
                  {name}
                </button>
              ))}
            </div>
          ))}
        </div>
        {other === null ? (
          <button type="button" onClick={() => setOther('')} className={`${textButton} mt-2`}>Something else</button>
        ) : (
          <div className="mt-3">
            <label htmlFor={`${id}-other`} className="sr-only">Other grades</label>
            <input id={`${id}-other`} type="text" autoFocus value={other} onChange={(event) => setOther(event.target.value)} maxLength={60} autoComplete="off" placeholder="Type it, such as Year 10" className={inputClass} />
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">{named === null ? 'How many classes in each grade?' : 'What are the classes called?'}</legend>
        {named === null ? (
          <div className="mt-2 grid grid-cols-6 gap-2 sm:flex">
            {CLASS_COUNTS.map((number) => (
              <button key={number} type="button" disabled={busy} aria-pressed={count === number} onClick={() => setCount(number)} className={`${chip(count === number)} !px-0 sm:w-11`}>
                {number}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-2">
            <label htmlFor={`${id}-named`} className="sr-only">Class names, with commas between them</label>
            <input id={`${id}-named`} type="text" autoFocus value={named} onChange={(event) => setNamed(event.target.value)} maxLength={200} autoComplete="off" placeholder="East, West" className={inputClass} />
          </div>
        )}
        <button type="button" onClick={() => setNamed(named === null ? '' : null)} className={`${textButton} mt-2`}>
          {named === null ? 'Ours have names, like East and West' : 'Use letters instead'}
        </button>
      </fieldset>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="submit" disabled={busy || !classes.length} className={darkButton}>
          {busy ? 'Please wait...' : grades.length ? `Add ${countOf(grades.length, 'Grade', 'Grades')}` : 'Add Grades'}
        </button>
        {onClose && (
          <button type="button" disabled={busy} onClick={onClose} className="min-h-[44px] rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50">
            Cancel
          </button>
        )}
        <p aria-live="polite" className="text-sm text-slate-600 [overflow-wrap:anywhere]">
          {classes.length > 0 && <>You&apos;ll get {countOf(classes.length, 'class', 'classes')}: {listOf(classes)}</>}
        </p>
      </div>
    </form>
  )
}
