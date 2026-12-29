'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import AccountForm, { AccountMode, submitClass } from '@/components/AccountForm'
import SchoolCard, { AccountNote, Problem, SchoolLoading } from '@/components/school/SchoolCard'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth/useAuth'
import { requestMessage, useMySchool } from '@/lib/school'

/** Where a school's invite link leads. */
function JoinSchool() {
  const router = useRouter()
  const code = useSearchParams().get('code') ?? ''
  const { user, loading, refreshAccount } = useAuth()
  const { mine, error: mineError, reload } = useMySchool()
  const [mode, setMode] = useState<AccountMode>('signup')
  const [invite, setInvite] = useState<{ school_name: string; name: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const loadInvite = useCallback(async () => {
    setError('')
    if (!code) return setError('This link is not complete. Please copy all of it, or ask your school for a new one.')
    try {
      setInvite(await api.getInvite(code))
    } catch (problem) {
      setError(requestMessage(problem))
    }
  }, [code])

  useEffect(() => {
    loadInvite()
  }, [loadInvite])

  const join = async () => {
    setError('')
    setBusy(true)
    try {
      await api.joinSchool(code)
      await refreshAccount()
      router.push('/teacher')
    } catch (problem) {
      setError(requestMessage(problem))
      setBusy(false)
    }
  }

  // Opening the link again after joining lands here too
  if (user && mine?.school && !busy) {
    return (
      <SchoolCard title={mine.school.name} subtitle="You already belong to this school">
        <Link href="/teacher" className={`${submitClass} flex items-center justify-center`}>Go to My Classes</Link>
      </SchoolCard>
    )
  }

  if (loading || (user && !mine && !mineError) || (!invite && !error)) return <SchoolLoading />

  if (!invite || (user && !mine)) {
    return (
      <SchoolCard title="Join Your School">
        <div className="space-y-4">
          <Problem>{error || mineError}</Problem>
          <button type="button" onClick={() => { loadInvite(); if (user) reload() }} className={submitClass}>Try Again</button>
          {!user && (
            <p className="text-sm text-slate-600 text-center">
              Already joined? <Link href="/login" className="font-medium text-slate-900 underline hover:text-slate-700 py-1">Sign in</Link>
            </p>
          )}
        </div>
      </SchoolCard>
    )
  }

  if (!user) {
    return (
      <SchoolCard
        title={mode === 'forgot' ? 'Reset Your Password' : `Join ${invite.school_name}`}
        subtitle={mode === 'forgot' ? 'After that, open your invite link again' : 'Create your teacher account, or sign in if you have one'}
      >
        <AccountForm
          mode={mode}
          onModeChange={setMode}
          forSchool
          returnTo={`/school/join?code=${encodeURIComponent(code)}`}
          initialName={invite.name}
        />
      </SchoolCard>
    )
  }

  return (
    <SchoolCard title={`Join ${invite.school_name}`} subtitle="You'll be able to make classes and lessons for your students">
      <div className="space-y-5">
        {error && <Problem>{error}</Problem>}
        <button type="button" onClick={join} disabled={busy} className={submitClass}>{busy ? 'Please wait...' : 'Join as a Teacher'}</button>
        <AccountNote isStudent={!!mine && !mine.school && mine.is_student} />
      </div>
    </SchoolCard>
  )
}

export default function JoinSchoolPage() {
  return (
    <Suspense fallback={<SchoolLoading />}>
      <JoinSchool />
    </Suspense>
  )
}
