'use client'

import { useId, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { inputClass } from '@/components/AccountForm'
import { api } from '@/lib/api'
import { CLASS_COUNTS, MOST_CLASSES, className, gradeChoices, lettersFor, splitNames } from '@/lib/gradeNames'
import { Change, countOf } from '@/lib/school'
import { darkButton } from './InviteList'

const chip = (on: boolean) =>
  `min-h-[44px] rounded-lg border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 ${
    on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-slate-500'
  }`
const textButton = 'py-1 text-sm font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900'
const stepButton = 'flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:border-slate-500 disabled:opacity-40'

interface NewGrade {
  name: string
  classes: string[]
}

/** Adds every grade with its classes. If one can't be added, the others still are. */
async function addGrades(grades: NewGrade[]) {
  const results = await Promise.allSettled(
    grades.map(async ({ name, classes }) => {
      const { grade_id } = await api.createGrade(name)
      await api.createClasses(grade_id, classes)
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
  // Grades with more or fewer classes than the rest
  const [counts, setCounts] = useState<Record<string, number>>({})
  // Set for schools whose classes go by names, such as East and West
  const [named, setNamed] = useState<string | null>(null)

  const choices = gradeChoices(taken)
  const countIn = (grade: string) => counts[grade] ?? count
  const grades: NewGrade[] = [...choices.flatMap((set) => set.names).filter((name) => picked.includes(name)), ...splitNames(other ?? '')].map((name) => ({
    name,
    classes: (named === null ? lettersFor(countIn(name)) : splitNames(named)).map((section) => className(name, section)),
  }))
  const total = grades.reduce((sum, { classes }) => sum + classes.length, 0)

  const add = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!total) return
    if (await change(() => addGrades(grades), `${countOf(grades.length, 'grade', 'grades')} and ${countOf(total, 'class', 'classes')} added.`)) onClose?.()
  }

  return (
    <form onSubmit={add} className="space-y-6">
      <fieldset>
        <legend className="font-medium text-slate-900">Which grades do you have?</legend>
        <div className="mt-3 space-y-3">
          {choices.map(({ label, names }) => (
            <div key={label} role="group" aria-label={label} className="sm:flex sm:items-center sm:gap-4">
              <div className="mb-1.5 text-sm text-slate-600 sm:mb-0 sm:w-28">{label}</div>
              <div className="flex flex-wrap gap-2">
                {names.map((name) => (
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

      {grades.length > 0 && (
        <fieldset>
          <legend className="font-medium text-slate-900">{named === null ? 'How many classes in each grade?' : 'What are the classes called?'}</legend>
          {named === null ? (
            <div className="mt-3 grid grid-cols-4 gap-2 sm:flex">
              {CLASS_COUNTS.map((number) => (
                <button
                  key={number}
                  type="button"
                  disabled={busy}
                  aria-pressed={count === number}
                  onClick={() => {
                    setCount(number)
                    setCounts({})
                  }}
                  className={`${chip(count === number)} !px-0 sm:w-11`}
                >
                  {number}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-3">
              <label htmlFor={`${id}-named`} className="sr-only">Class names, with commas between them</label>
              <input id={`${id}-named`} type="text" autoFocus value={named} onChange={(event) => setNamed(event.target.value)} maxLength={200} autoComplete="off" placeholder="East, West" className={inputClass} />
            </div>
          )}
          <button type="button" onClick={() => setNamed(named === null ? '' : null)} className={`${textButton} mt-2`}>
            {named === null ? 'Ours have names, like East and West' : 'Use letters instead'}
          </button>

          {total > 0 && (
            <ul aria-label="The classes you'll get" className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 px-4">
              {grades.map(({ name, classes }) => (
                <li key={name} className="flex min-h-[56px] items-center gap-3 py-2">
                  <div className="min-w-0 flex-1 sm:flex sm:gap-4">
                    <div className="font-medium text-slate-900 [overflow-wrap:anywhere] sm:w-24 sm:flex-shrink-0">{name}</div>
                    <div className="text-slate-600 [overflow-wrap:anywhere]">{classes.join(', ')}</div>
                  </div>
                  {named === null && (
                    <div className="flex gap-1.5">
                      <button type="button" disabled={busy || classes.length === 1} onClick={() => setCounts({ ...counts, [name]: classes.length - 1 })} aria-label={`One class fewer in ${name}`} className={stepButton}>
                        <Minus className="h-4 w-4" />
                      </button>
                      <button type="button" disabled={busy || classes.length === MOST_CLASSES} onClick={() => setCounts({ ...counts, [name]: classes.length + 1 })} aria-label={`One more class in ${name}`} className={stepButton}>
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </fieldset>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={busy || !total} className={darkButton}>
          {busy ? 'Please wait...' : total ? `Add ${countOf(total, 'Class', 'Classes')}` : 'Add Classes'}
        </button>
        {onClose && (
          <button type="button" disabled={busy} onClick={onClose} className="min-h-[44px] rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50">
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
