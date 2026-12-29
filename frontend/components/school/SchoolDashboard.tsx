'use client'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Auth from '@/components/Auth'
import HomeButton from '@/components/HomeButton'
import Toast from '@/components/Toast'
import { inputClass } from '@/components/AccountForm'
import GradeList from './GradeList'
import InviteList, { AdministratorTag, dangerButton, plainButton } from './InviteList'
import { Problem } from './SchoolCard'
import { api } from '@/lib/api'
import { AdminSchool, SchoolPerson, countOf, useChange } from '@/lib/school'

interface SchoolDashboardProps {
  mine: AdminSchool
  reload: () => Promise<void>
  reloadError: string
}

/** Where a school's administrators invite teachers and see who has joined. */
export default function SchoolDashboard({ mine, reload, reloadError }: SchoolDashboardProps) {
  const id = useId()
  const router = useRouter()
  const [name, setName] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  const { change, busy, error, toast, say, closeToast } = useChange(reload)

  const invite = async (event: React.FormEvent) => {
    event.preventDefault()
    const teacher = name.trim()
    if (!teacher) return
    if (await change(() => api.inviteTeacher(teacher), `Invite ready. Send the link to ${teacher}.`)) setName('')
  }

  const remove = async (person: SchoolPerson) => {
    await change(() => api.removeFromSchool(person.user_id), `${person.name} has been removed.`)
    setRemoving(null)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        compact
        leftContent={<HomeButton label="My Classes" onClick={() => router.push('/teacher')} />}
        rightContent={<Auth />}
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 sm:space-y-10">
        <header>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight [overflow-wrap:anywhere]">{mine.school.name}</h1>
          <p className="mt-2 text-slate-600">Invite your teachers, list your classes and choose who teaches each one. Teachers can add classes of their own too.</p>
        </header>

        {(error || reloadError) && <Problem>{error || reloadError}</Problem>}

        <section aria-labelledby={`${id}-invite`} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h2 id={`${id}-invite`} className="text-lg font-semibold text-slate-900">Invite a teacher</h2>
          <p className="mt-1 text-sm text-slate-600">You&apos;ll get a link to send them on WhatsApp or by email. It works once, for 14 days.</p>
          <form onSubmit={invite} className="mt-4 flex flex-col sm:flex-row gap-3">
            <label htmlFor={`${id}-name`} className="sr-only">Teacher&apos;s name</label>
            <input id={`${id}-name`} type="text" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="Teacher's name" className={`${inputClass} sm:flex-1`} />
            <button type="submit" disabled={busy} className="px-5 py-2.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium min-h-[44px]">
              Create Invite
            </button>
          </form>

          {mine.invites.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-medium text-slate-700">Waiting to join</h3>
              <InviteList
                schoolName={mine.school.name}
                invites={mine.invites}
                busy={busy}
                onCancel={(open) => change(() => api.cancelInvite(open.invite_id), `The invite for ${open.name} no longer works.`)}
                say={say}
              />
            </div>
          )}
        </section>

        <GradeList grades={mine.grades} people={mine.people} busy={busy} change={change} />

        <section aria-labelledby={`${id}-people`} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h2 id={`${id}-people`} className="text-lg font-semibold text-slate-900">
            Teachers <span className="text-sm font-normal text-slate-500">{mine.people.length}</span>
          </h2>
          <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
            {mine.people.map((person) => (
              <li key={person.user_id} className="py-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <div className="flex-1 min-w-[12rem]">
                    <div className="font-medium text-slate-900 [overflow-wrap:anywhere]">
                      {person.name}
                      {person.user_id === mine.user_id && <span className="font-normal text-slate-500"> (you)</span>}
                      {person.role === 'admin' && <AdministratorTag />}
                    </div>
                    <div className="text-sm text-slate-500 [overflow-wrap:anywhere]">{person.email}</div>
                    <div className="text-sm text-slate-500">
                      {countOf(person.classes, 'class', 'classes')}, {countOf(person.students, 'student', 'students')}
                    </div>
                  </div>
                  {person.user_id !== mine.user_id && removing !== person.user_id && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => change(
                          () => api.changeSchoolRole(person.user_id, person.role === 'admin' ? 'teacher' : 'admin'),
                          person.role === 'admin' ? `${person.name} is no longer an administrator.` : `${person.name} can now run the school too.`
                        )}
                        className={plainButton}
                      >
                        {person.role === 'admin' ? 'Remove as administrator' : 'Make administrator'}
                      </button>
                      <button type="button" disabled={busy} onClick={() => setRemoving(person.user_id)} aria-label={`Remove ${person.name}`} className={plainButton}>
                        Remove
                      </button>
                    </div>
                  )}
                </div>
                {removing === person.user_id && (
                  <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-900">
                    <p>
                      Remove {person.name} from the school? They won&apos;t be able to use their classes any more. The classes and their students&apos; work are kept, and come back if you invite them again.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button type="button" disabled={busy} onClick={() => remove(person)} className={dangerButton}>Remove</button>
                      <button type="button" disabled={busy} onClick={() => setRemoving(null)} className={`${plainButton} bg-white`}>Keep</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </main>

      {toast && <Toast key={toast} message={toast} duration={5000} onClose={closeToast} />}
    </div>
  )
}
