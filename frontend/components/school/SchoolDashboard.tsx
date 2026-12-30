'use client'

import { useId } from 'react'
import { useRouter } from 'next/navigation'
import { Copy } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Auth from '@/components/Auth'
import HomeButton from '@/components/HomeButton'
import Toast from '@/components/Toast'
import { plainButton } from './InviteList'
import { Problem } from './SchoolCard'
import TeacherList from './TeacherList'
import { AdminSchool, copyText, studentMessage, useChange } from '@/lib/school'

interface SchoolDashboardProps {
  mine: AdminSchool
  reload: () => Promise<void>
  reloadError: string
}

/** Where a school's administrators bring in its teachers and students, and see who teaches what. */
export default function SchoolDashboard({ mine, reload, reloadError }: SchoolDashboardProps) {
  const router = useRouter()
  const { change, busy, error, toast, say, closeToast } = useChange(reload)

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        compact
        leftContent={<HomeButton label="My Classes" onClick={() => router.push('/teacher')} />}
        rightContent={<Auth />}
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <h1 className="mb-6 text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight [overflow-wrap:anywhere]">{mine.school.name}</h1>
        {(error || reloadError) && <div className="mb-6"><Problem>{error || reloadError}</Problem></div>}
        <div className="space-y-6">
          <Students mine={mine} say={say} />
          <TeacherList mine={mine} busy={busy} change={change} say={say} />
        </div>
      </main>

      {toast && <Toast key={toast} message={toast} duration={5000} onClose={closeToast} />}
    </div>
  )
}

/** How many students the school has, and the code that lets more in. */
function Students({ mine: { school, students }, say }: { mine: AdminSchool; say: (message: string) => void }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:gap-10 sm:p-6">
      <h2 id={id} className="flex items-baseline gap-2 sm:block">
        <span className="text-4xl font-semibold tabular-nums text-slate-900">{students}</span>{' '}
        <span className="font-medium text-slate-700 sm:block">{students === 1 ? 'student' : 'students'}</span>
      </h2>
      <div className="min-w-0 flex-1 border-t border-slate-200 pt-5 sm:border-l sm:border-t-0 sm:pl-10 sm:pt-0">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div>
            <div className="text-sm text-slate-600">Student code</div>
            <div className="font-mono text-2xl font-semibold tracking-widest text-slate-900">{school.join_code}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => copyText(school.join_code, () => say('Code copied.'))} className={`${plainButton} inline-flex items-center gap-2`}>
              <Copy className="h-4 w-4" />
              Copy code
            </button>
            <button type="button" onClick={() => copyText(studentMessage(school), () => say('Message copied. Send it to your students.'))} className={plainButton}>
              Copy message
            </button>
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-600">Students sign up, enter this code and pick their class.</p>
      </div>
    </section>
  )
}
