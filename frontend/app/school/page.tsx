'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import AccountForm, { AccountMode, inputClass, submitClass } from '@/components/AccountForm'
import SchoolCard, { AccountNote, Problem, SchoolLoading } from '@/components/school/SchoolCard'
import SchoolDashboard from '@/components/school/SchoolDashboard'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth/useAuth'
import { requestMessage, useMySchool } from '@/lib/school'

/** Set up a school, or look after the one you run. */
export default function SchoolPage() {
  const { user, loading } = useAuth()
  const { mine, error, reload } = useMySchool()
  const [mode, setMode] = useState<AccountMode>('signup')

  if (loading) return <SchoolLoading />

  if (!user) {
    return (
      <SchoolCard
        title={mode === 'forgot' ? 'Reset Your Password' : 'Set Up Your School'}
        subtitle={mode === 'forgot' ? "We'll email you a link to choose a new one" : 'First, your own account. Then you can name your school and invite its teachers.'}
      >
        <AccountForm mode={mode} onModeChange={setMode} forSchool returnTo="/school" />
      </SchoolCard>
    )
  }

  if (!mine) {
    if (!error) return <SchoolLoading />
    return (
      <SchoolCard title="Your School">
        <div className="space-y-4">
          <Problem>{error}</Problem>
          <button type="button" onClick={reload} className={submitClass}>Try Again</button>
        </div>
      </SchoolCard>
    )
  }

  if (!mine.school) return <NameSchool isStudent={mine.is_student} onCreated={reload} />
  if (mine.role === 'admin') return <SchoolDashboard mine={mine} reload={reload} reloadError={error} />

  return (
    <SchoolCard title={mine.school.name} subtitle="You're a teacher at this school">
      <div className="space-y-5">
        <div className="text-sm text-slate-600">
          <p className="mb-2">These people run the school on MathMentor:</p>
          <ul className="space-y-1">
            {mine.admins.map((admin) => (
              <li key={admin.email} className="[overflow-wrap:anywhere]">
                <span className="font-medium text-slate-900">{admin.name}</span>, {admin.email}
              </li>
            ))}
          </ul>
        </div>
        <Link href="/teacher" className={`${submitClass} flex items-center justify-center`}>Go to My Classes</Link>
      </div>
    </SchoolCard>
  )
}

function NameSchool({ isStudent, onCreated }: { isStudent: boolean; onCreated: () => Promise<void> }) {
  const id = useId()
  const { refreshAccount } = useAuth()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2) return setError("Please enter your school's name.")
    setError('')
    setBusy(true)
    try {
      await api.createSchool(name.trim())
      await refreshAccount()
      await onCreated()
    } catch (problem) {
      setError(requestMessage(problem))
      setBusy(false)
    }
  }

  return (
    <SchoolCard title="Name Your School" subtitle="Teachers will see this when you invite them">
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <Problem>{error}</Problem>}
        <div>
          <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-2">School Name</label>
          <input id={id} type="text" autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} className={inputClass} />
        </div>
        <button type="submit" disabled={busy} className={submitClass}>{busy ? 'Please wait...' : 'Create School'}</button>
        <AccountNote isStudent={isStudent} />
      </form>
    </SchoolCard>
  )
}
