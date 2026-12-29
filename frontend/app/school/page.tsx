'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { submitClass } from '@/components/AccountForm'
import SchoolCard, { Problem, SchoolLoading } from '@/components/school/SchoolCard'
import SchoolDashboard from '@/components/school/SchoolDashboard'
import { useAuth } from '@/lib/auth/useAuth'
import { UserRole } from '@/lib/auth/types'
import { useMySchool } from '@/lib/school'

const linkButton = `${submitClass} flex items-center justify-center`

/** Look after the school you run, or see who runs the one you teach at. */
export default function SchoolPage() {
  const router = useRouter()
  const { user, profile, loading } = useAuth()
  const { mine, error, reload } = useMySchool()

  useEffect(() => {
    if (!loading && !user) router.replace('/login')
  }, [loading, user, router])

  if (loading || !user || (!mine && !error)) return <SchoolLoading />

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
