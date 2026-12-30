'use client'

import { useId, useState } from 'react'
import { inputClass } from '@/components/AccountForm'
import InviteList, { AdministratorTag, dangerButton, darkButton, plainButton } from './InviteList'
import { api } from '@/lib/api'
import { AdminSchool, Change, SchoolPerson, countOf } from '@/lib/school'

interface TeacherListProps {
  mine: AdminSchool
  busy: boolean
  change: Change
  /** Shows a short message, such as that a link was copied */
  say: (message: string) => void
}

const panel = 'bg-white border border-slate-200 rounded-xl p-5 sm:p-6'

/** Lists everyone at the school with the classes they teach, and invites more teachers. */
export default function TeacherList({ mine, busy, change, say }: TeacherListProps) {
  const id = useId()
  const [name, setName] = useState('')

  const invite = async (event: React.FormEvent) => {
    event.preventDefault()
    const teacher = name.trim()
    if (!teacher) return
    if (await change(() => api.inviteTeacher(teacher), `Invite ready. Send the link to ${teacher}.`)) setName('')
  }

  return (
    <>
      <section aria-labelledby={`${id}-invite`} className={panel}>
        <h2 id={`${id}-invite`} className="text-lg font-semibold text-slate-900">Invite a teacher</h2>
        <p className="mt-1 text-sm text-slate-600">You&apos;ll get a link to send them. They use it to create their account, and it works once, for 14 days.</p>
        <form onSubmit={invite} className="mt-4 flex flex-col sm:flex-row gap-3">
          <label htmlFor={`${id}-name`} className="sr-only">Teacher&apos;s name</label>
          <input id={`${id}-name`} type="text" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} autoComplete="off" placeholder="Teacher's name" className={`${inputClass} sm:flex-1`} />
          <button type="submit" disabled={busy} className={darkButton}>Create Invite</button>
        </form>
        {mine.invites.length > 0 && (
          <div className="mt-6">
            <h3 className="mb-2 font-medium text-slate-900">
              Not joined yet <span className="text-sm font-normal text-slate-600">{mine.invites.length}</span>
            </h3>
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

      <section aria-labelledby={`${id}-people`} className={panel}>
        <h2 id={`${id}-people`} className="mb-3 text-lg font-semibold text-slate-900">
          Who teaches what
        </h2>
        <ul className="divide-y divide-slate-200 border-t border-slate-200">
          {mine.people.map((person) => (
            <Person key={person.user_id} person={person} isMe={person.user_id === mine.user_id} busy={busy} change={change} />
          ))}
        </ul>
      </section>
    </>
  )
}

function Person({ person, isMe, busy, change }: { person: SchoolPerson; isMe: boolean; busy: boolean; change: Change }) {
  const [open, setOpen] = useState<'manage' | 'remove' | null>(null)
  const runs = person.role === 'admin'

  const changeRole = async () => {
    await change(
      () => api.changeSchoolRole(person.user_id, runs ? 'teacher' : 'admin'),
      runs ? `${person.name} is no longer an administrator.` : `${person.name} can now run the school too.`
    )
    setOpen(null)
  }

  return (
    <li className="py-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_5.5rem]">
        <div className="min-w-0 text-sm text-slate-600 [overflow-wrap:anywhere]">
          <div className="text-base font-medium text-slate-900">
            {person.name}
            {isMe && <span className="font-normal text-slate-600"> (you)</span>}
            {runs && <AdministratorTag />}
          </div>
          <div>{person.email}</div>
        </div>
        <div className="col-span-2 row-start-2 min-w-0 text-sm sm:col-span-1 sm:row-start-auto sm:text-base">
          {person.classes.length ? (
            <ul className="space-y-1">
              {person.classes.map((row) => (
                <li key={row.classroom_id} className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 text-slate-900 [overflow-wrap:anywhere]">{row.name}</span>
                  <span className="whitespace-nowrap text-sm text-slate-600">{countOf(row.students, 'student', 'students')}</span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-sm text-slate-600">No classes yet</span>
          )}
        </div>
        {!isMe && (
          <div className="col-start-2 row-start-1 text-right sm:col-start-3">
            <button type="button" aria-expanded={!!open} onClick={() => setOpen(open ? null : 'manage')} aria-label={open ? `Close ${person.name}` : `Manage ${person.name}`} className={plainButton}>
              {open ? 'Close' : 'Manage'}
            </button>
          </div>
        )}
      </div>
      {open === 'manage' && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={changeRole} className={plainButton}>{runs ? 'Remove as administrator' : 'Make administrator'}</button>
          <button type="button" disabled={busy} onClick={() => setOpen('remove')} className={`${plainButton} !text-red-700`}>Remove from school</button>
        </div>
      )}
      {open === 'remove' && (
        <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-900">
          <p>
            Remove {person.name} from the school? They won&apos;t be able to use their classes any more. The classes and their students&apos; work are kept, and come back if you invite them again.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} onClick={() => change(() => api.removeFromSchool(person.user_id), `${person.name} has been removed.`)} className={dangerButton}>Remove</button>
            <button type="button" disabled={busy} onClick={() => setOpen(null)} className={`${plainButton} bg-white`}>Keep</button>
          </div>
        </div>
      )}
    </li>
  )
}
