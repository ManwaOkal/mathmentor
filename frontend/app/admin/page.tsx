'use client'

import { useCallback, useEffect, useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Auth from '@/components/Auth'
import HomeButton from '@/components/HomeButton'
import Toast from '@/components/Toast'
import { inputClass, submitClass } from '@/components/AccountForm'
import InviteList, { dangerButton, plainButton } from '@/components/school/InviteList'
import { Problem, SchoolLoading } from '@/components/school/SchoolCard'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth/useAuth'
import { UserRole } from '@/lib/auth/types'
import { ListedSchool, countOf, dayOf, requestMessage, useChange } from '@/lib/school'

/** Where the site administrator creates schools and sends each one's administrator their link. */
export default function AdminPage() {
  const router = useRouter()
  const id = useId()
  const { profile, loading } = useAuth()
  const isAdmin = profile?.role === UserRole.ADMIN
  const userId = profile?.id
  const [schools, setSchools] = useState<ListedSchool[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [name, setName] = useState('')
  const [head, setHead] = useState('')

  const reload = useCallback(async () => {
    setLoadError('')
    try {
      setSchools(await api.getSchools())
    } catch (problem) {
      setLoadError(requestMessage(problem))
    }
  }, [])
  const { change, busy, error, toast, say, closeToast } = useChange(reload)

  useEffect(() => {
    if (loading) return
    if (!isAdmin) router.replace(userId ? '/' : '/login')
    else reload()
  }, [loading, isAdmin, userId, reload, router])

  if (!isAdmin || (!schools && !loadError)) return <SchoolLoading />

  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    const [school, person] = [name.trim(), head.trim()]
    if (school.length < 2 || !person) return
    if (await change(() => api.createSchool(school, person), `${school} is ready. Send ${person} the link.`)) {
      setName('')
      setHead('')
    }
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
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">Schools</h1>
          <p className="mt-2 text-slate-600">Create a school, then send its administrator their link. They invite the teachers themselves.</p>
        </header>

        {(error || loadError) && <Problem>{error || loadError}</Problem>}

        <section aria-labelledby={`${id}-new`} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h2 id={`${id}-new`} className="text-lg font-semibold text-slate-900">Create a school</h2>
          <form onSubmit={create} className="mt-4 grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor={`${id}-name`} className="block text-sm font-medium text-slate-700 mb-2">School name</label>
              <input id={`${id}-name`} type="text" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={150} autoComplete="off" className={inputClass} />
            </div>
            <div>
              <label htmlFor={`${id}-head`} className="block text-sm font-medium text-slate-700 mb-2">Who will run it?</label>
              <input id={`${id}-head`} type="text" value={head} onChange={(e) => setHead(e.target.value)} required maxLength={100} autoComplete="off" placeholder="Their full name" className={inputClass} />
            </div>
            <button type="submit" disabled={busy} className={`${submitClass} sm:w-auto sm:justify-self-start sm:px-6`}>Create School</button>
          </form>
        </section>

        {schools && (
          <section aria-labelledby={`${id}-all`}>
            <h2 id={`${id}-all`} className="text-lg font-semibold text-slate-900">
              All schools <span className="text-sm font-normal text-slate-500">{schools.length}</span>
            </h2>
            {schools.length === 0 && <p className="mt-3 text-slate-600">No schools yet. The first one you create will show here.</p>}
            <ul className="mt-3 space-y-4">
              {schools.map((school) => (
                <SchoolRow key={school.school_id} school={school} busy={busy} change={change} say={say} />
              ))}
            </ul>
          </section>
        )}
        {!schools && <button type="button" onClick={reload} className={plainButton}>Try Again</button>}
      </main>

      {toast && <Toast key={toast} message={toast} duration={5000} onClose={closeToast} />}
    </div>
  )
}

interface SchoolRowProps {
  school: ListedSchool
  busy: boolean
  change: (request: () => Promise<unknown>, done: string) => Promise<boolean>
  say: (message: string) => void
}

function SchoolRow({ school, busy, change, say }: SchoolRowProps) {
  const id = useId()
  const [open, setOpen] = useState<'invite' | 'delete' | null>(null)
  const [person, setPerson] = useState('')

  const invite = async (event: React.FormEvent) => {
    event.preventDefault()
    const who = person.trim()
    if (!who) return
    if (await change(() => api.inviteAdministrator(school.school_id, who), `Link ready. Send it to ${who}.`)) {
      setPerson('')
      setOpen(null)
    }
  }

  return (
    <li className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="flex-1 min-w-[12rem]">
          <h3 className="font-semibold text-slate-900 [overflow-wrap:anywhere]">{school.name}</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            {school.people ? countOf(school.people, 'person', 'people') : 'Nobody has joined yet'}, created {dayOf(school.created_at)}
          </p>
          {school.admins.length > 0 && (
            <ul className="mt-2 text-sm text-slate-600 space-y-0.5">
              {school.admins.map((admin) => (
                <li key={admin.email} className="[overflow-wrap:anywhere]">
                  Run by <span className="font-medium text-slate-900">{admin.name}</span>, {admin.email}
                </li>
              ))}
            </ul>
          )}
        </div>
        {!open && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpen('invite')} aria-label={`New administrator link for ${school.name}`} className={plainButton}>New administrator link</button>
            {school.people === 0 && (
              <button type="button" onClick={() => setOpen('delete')} aria-label={`Delete ${school.name}`} className={plainButton}>Delete</button>
            )}
          </div>
        )}
      </div>

      {open === 'invite' && (
        <form onSubmit={invite} className="mt-4 bg-slate-50 rounded-lg p-4">
          <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-2">Who will help run {school.name}?</label>
          <input id={id} type="text" value={person} onChange={(e) => setPerson(e.target.value)} required maxLength={100} autoComplete="off" autoFocus placeholder="Their full name" className={`${inputClass} bg-white`} />
          <div className="mt-3 flex gap-2">
            <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Create Link</button>
            <button type="button" onClick={() => setOpen(null)} className={`${plainButton} bg-white`}>Close</button>
          </div>
        </form>
      )}

      {open === 'delete' && (
        <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-900">
          <p>Delete {school.name}? Any links you have sent for it will stop working.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} onClick={() => change(() => api.deleteSchool(school.school_id), `${school.name} has been deleted.`)} className={dangerButton}>Delete</button>
            <button type="button" disabled={busy} onClick={() => setOpen(null)} className={`${plainButton} bg-white`}>Keep</button>
          </div>
        </div>
      )}

      {school.invites.length > 0 && (
        <div className="mt-5">
          <h4 className="mb-2 text-sm font-medium text-slate-700">Waiting to join</h4>
          <InviteList
            schoolName={school.name}
            invites={school.invites.map((waiting) => ({ ...waiting, role: 'admin' }))}
            busy={busy}
            onCancel={(waiting) => change(() => api.cancelAdministratorInvite(waiting.invite_id), `The link for ${waiting.name} no longer works.`)}
            say={say}
          />
        </div>
      )}
    </li>
  )
}
