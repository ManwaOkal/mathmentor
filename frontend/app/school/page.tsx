'use client'

import { useState } from 'react'
import Link from 'next/link'
import AccountForm, { ACCOUNT_TITLES, AccountMode, submitClass } from '@/components/AccountForm'
import SchoolCard, { Problem, SchoolLoading } from '@/components/school/SchoolCard'
import SchoolDashboard from '@/components/school/SchoolDashboard'
import { linkNotice } from '@/lib/auth/messages'
import { useAuth } from '@/lib/auth/useAuth'
import { UserRole } from '@/lib/auth/types'
import { useMySchool } from '@/lib/school'
import { emailLink } from '@/lib/supabase'

const linkButton = `${submitClass} flex items-center justify-center`

function SchoolSignIn() {
  const [mode, setMode] = useState<AccountMode>('signin')
  const { title, subtitle } = mode === 'signin' ? { title: 'School Sign In', subtitle: 'For school administrators and teachers' } : ACCOUNT_TITLES[mode]
  return (
    <SchoolCard title={title} subtitle={subtitle}>
      <AccountForm mode={mode} onModeChange={setMode} notice={linkNotice(emailLink.error)} inviteOnly returnTo="/school" />
    </SchoolCard>
  )
}

/** Sign in to your school, then look after it if you run it, or see who does if you teach there. */
export default function SchoolPage() {
  const { user, profile, loading } = useAuth()
  const { mine, error, reload } = useMySchool()

  if (!loading && !user) return <SchoolSignIn />
  if (loading || (!mine && !error)) return <SchoolLoading />

  if (!mine) {
    return (
      <SchoolCard title="Your School">
        <div className="space-y-4">
          <Problem>{error}</Problem>
          <button type="button" onClick={reload} className={submitClass}>Try Again</button>
        </div>
      </SchoolCard>
    )
  }

  if (!mine.school) {
    if (profile?.role === UserRole.ADMIN) {
      return (
        <SchoolCard title="You're Not in a School" subtitle="As the MathMentor administrator, you create schools for others to run">
          <Link href="/admin" className={linkButton}>Manage Schools</Link>
        </SchoolCard>
      )
    }
    const teaches = profile?.role === UserRole.TEACHER
    return (
      <SchoolCard title="You're Not in a School Yet" subtitle="Ask your school's administrator for an invite link, then open it to join">
        <Link href={teaches ? '/teacher' : '/student'} className={linkButton}>{teaches ? 'Go to My Classes' : 'Go to My Lessons'}</Link>
      </SchoolCard>
    )
  }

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
        <Link href="/teacher" className={linkButton}>Go to My Classes</Link>
      </div>
    </SchoolCard>
  )
}
