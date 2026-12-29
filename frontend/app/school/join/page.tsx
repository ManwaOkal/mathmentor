'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import AccountForm, { AccountMode, submitClass } from '@/components/AccountForm'
import SchoolCard, { AccountNote, Problem, SchoolLoading } from '@/components/school/SchoolCard'
import { api } from '@/lib/api'
import { linkNotice } from '@/lib/auth/messages'
import { useAuth } from '@/lib/auth/useAuth'
import { OpenedInvite, requestMessage, useMySchool } from '@/lib/school'
import { emailLink } from '@/lib/supabase'

/** Where a school's invite link leads. */
function JoinSchool() {
  const router = useRouter()
  const code = useSearchParams().get('code') ?? ''
  const { user, loading, refreshAccount } = useAuth()
  const { mine, error: mineError, reload } = useMySchool()
  const [chosenMode, setMode] = useState<AccountMode>()
  const [invite, setInvite] = useState<OpenedInvite | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Someone whose confirmation link didn't work already has an account
  const mode = chosenMode ?? (emailLink.error ? 'signin' : 'signup')
  const toRun = invite?.role === 'admin'
  // Someone who already teaches there can be given a link to run it
  const promotes = toRun && !!mine?.school && mine.role === 'teacher' && mine.school.school_id === invite.school_id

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
      router.push(toRun ? '/school' : '/teacher')
    } catch (problem) {
      setError(requestMessage(problem))
      setBusy(false)
    }
  }

  // Opening the link again after joining lands here too
  if (user && mine?.school && !busy && !promotes) {
    return (
      <SchoolCard title={mine.school.name} subtitle="You already belong to this school">
        <Link href={mine.role === 'admin' ? '/school' : '/teacher'} className={`${submitClass} flex items-center justify-center`}>
          {mine.role === 'admin' ? 'Go to My School' : 'Go to My Classes'}
        </Link>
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

  const title = `${toRun ? 'Run' : 'Join'} ${invite.school_name}`

  if (!user) {
    return (
      <SchoolCard
        title={mode === 'forgot' ? 'Reset Your Password' : title}
        subtitle={mode === 'forgot' ? 'After that, open your invite link again' : `Create your ${toRun ? 'administrator' : 'teacher'} account, or sign in if you have one`}
      >
        <AccountForm
          mode={mode}
          onModeChange={setMode}
          notice={linkNotice(emailLink.error)}
          forSchool
          returnTo={`/school/join?code=${encodeURIComponent(code)}`}
          initialName={invite.name}
        />
      </SchoolCard>
    )
  }

  return (
    <SchoolCard
      title={title}
      subtitle={toRun ? "You'll invite the school's teachers, and can teach your own classes too" : "You'll be able to make classes and lessons for your students"}
    >
      <div className="space-y-5">
        {error && <Problem>{error}</Problem>}
        <button type="button" onClick={join} disabled={busy} className={submitClass}>{busy ? 'Please wait...' : toRun ? 'Become Administrator' : 'Join as a Teacher'}</button>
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
