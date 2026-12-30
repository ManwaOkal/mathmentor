'use client'

import { useCallback, useEffect, useId, useState } from 'react'
import { AlertCircle, Check, Copy } from 'lucide-react'
import { api } from '@/lib/api'
import { StudentSchool, requestMessage } from '@/lib/school'

interface JoinClassroomProps {
  onJoinSuccess: (classroomId: string) => void
}

/** Takes a school's code and shows its classes to pick from. A class's own code goes straight in. */
export default function JoinClassroom({ onJoinSuccess }: JoinClassroomProps) {
  const id = useId()
  const [code, setCode] = useState('')
  // Null until they have loaded
  const [schools, setSchools] = useState<StudentSchool[] | null>(null)
  // Someone already at a school rarely needs another code
  const [another, setAnother] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const loadSchools = useCallback(async () => setSchools(await api.getStudentSchools()), [])

  useEffect(() => {
    // Without the list there is still the box for a code
    loadSchools().catch(() => setSchools([]))
  }, [loadSchools])

  const attempt = async (request: () => Promise<void>) => {
    setError('')
    setBusy(true)
    try {
      await request()
    } catch (problem) {
      setError(requestMessage(problem))
    } finally {
      setBusy(false)
    }
  }

  const enterCode = (event: React.FormEvent) => {
    event.preventDefault()
    attempt(async () => {
      const joined = await api.joinClassroom(code.trim().toUpperCase())
      if ('classroom_id' in joined) return onJoinSuccess(joined.classroom_id)
      await loadSchools()
      setCode('')
      setAnother(false)
    })
  }

  const pick = (classroomId: string) =>
    attempt(async () => {
      await api.joinSchoolClass(classroomId)
      onJoinSuccess(classroomId)
    })

  const paste = async () => {
    try {
      setCode((await navigator.clipboard.readText()).trim().toUpperCase().slice(0, 10))
    } catch {
      // The browser said no, so the code can still be typed
    }
  }

  if (!schools) {
    return (
      <div role="status" className="flex justify-center py-10">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900"></div>
        <span className="sr-only">Loading</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {schools.map((school) => (
        <section key={school.school_id} aria-labelledby={`${id}-${school.school_id}`}>
          <h3 id={`${id}-${school.school_id}`} className="font-semibold text-slate-900 [overflow-wrap:anywhere]">{school.name}</h3>
          {school.classes.length ? (
            <>
              <p className="mt-1 text-sm text-slate-600">Pick your class</p>
              <ul className="mt-3 max-h-80 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200">
                {school.classes.map((row) => (
                  <li key={row.classroom_id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <div className="font-medium text-slate-900">{row.name}</div>
                      <div className="text-sm text-slate-600">{row.teacher}</div>
                    </div>
                    {row.joined ? (
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-green-800">
                        <Check className="h-4 w-4" />
                        Joined
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => pick(row.classroom_id)}
                        aria-label={`Join ${row.name} with ${row.teacher}`}
                        className="min-h-[44px] rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Join
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-1 text-sm text-slate-600">You&apos;re in. Your teachers haven&apos;t added their classes yet, so please come back soon.</p>
          )}
        </section>
      ))}

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
          {error}
        </div>
      )}

      {schools.length > 0 && !another ? (
        <button type="button" onClick={() => setAnother(true)} className="py-2 text-sm font-medium text-slate-900 underline underline-offset-2 hover:text-slate-700">
          Have another code?
        </button>
      ) : (
        <form onSubmit={enterCode}>
          <label htmlFor={id} className="mb-3 block text-sm text-slate-700">Enter the code from your school or teacher</label>
          <div className="relative">
            <input
              id={id}
              type="text"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="ABC123"
              maxLength={10}
              required
              autoFocus={another}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={busy}
              className="w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-3.5 pr-12 text-center font-mono text-xl uppercase tracking-widest text-slate-900 transition-colors placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <button type="button" onClick={paste} aria-label="Paste the code" title="Paste the code" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
              <Copy className="h-4 w-4" />
            </button>
          </div>
          <button
            type="submit"
            disabled={busy || !code.trim()}
            className="mt-4 min-h-[44px] w-full rounded-xl bg-slate-900 px-6 py-3 font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Please wait...' : 'Continue'}
          </button>
        </form>
      )}
    </div>
  )
}
