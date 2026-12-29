'use client'

import { useId, useState } from 'react'
import { inputClass } from '@/components/AccountForm'
import InviteList, { AdministratorTag, dangerButton, darkButton, plainButton } from './InviteList'
import { api } from '@/lib/api'
import { AdminSchool, Change, SchoolInvite, SchoolPerson, countOf } from '@/lib/school'

interface TeacherListProps {
  mine: AdminSchool
  busy: boolean
  change: Change
  /** Shows a short message, such as that a link was copied */
  say: (message: string) => void
}

const panel = 'bg-white border border-slate-200 rounded-xl p-5 sm:p-6'

/** Invites teachers, and lists everyone at the school with the classes they teach. */
export default function TeacherList({ mine, busy, change, say }: TeacherListProps) {
  const id = useId()
  const [name, setName] = useState('')
  const classes = mine.grades.flatMap((grade) => grade.classes)

  const invite = async (event: React.FormEvent) => {
    event.preventDefault()
    const teacher = name.trim()
    if (!teacher) return
    if (await change(() => api.inviteTeacher(teacher), `Invite ready. Send the link to ${teacher}.`)) setName('')
  }

  const planned = ({ invite_id }: SchoolInvite) => {
    const names = classes.filter((row) => row.invite_id === invite_id).map((row) => row.name)
    return names.length ? `Will teach ${names.join(', ')}` : 'No classes chosen yet'
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby={`${id}-invite`} className={panel}>
        <h2 id={`${id}-invite`} className="text-lg font-semibold text-slate-900">Invite a teacher</h2>
        <p className="mt-1 text-sm text-slate-600">You&apos;ll get a link to send them. It works once, for 14 days.</p>
        <form onSubmit={invite} className="mt-4 flex flex-col sm:flex-row gap-3">
          <label htmlFor={`${id}-name`} className="sr-only">Teacher&apos;s name</label>
          <input id={`${id}-name`} type="text" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} autoComplete="off" placeholder="Teacher's name" className={`${inputClass} sm:flex-1`} />
          <button type="submit" disabled={busy} className={darkButton}>Create Invite</button>
        </form>
      </section>

      {mine.invites.length > 0 && (
        <section aria-labelledby={`${id}-waiting`} className={panel}>
          <h2 id={`${id}-waiting`} className="mb-3 text-lg font-semibold text-slate-900">
            Not joined yet <span className="text-sm font-normal text-slate-600">{mine.invites.length}</span>
          </h2>
          <InviteList
            schoolName={mine.school.name}
            invites={mine.invites}
            busy={busy}
            onCancel={(open) => change(() => api.cancelInvite(open.invite_id), `The invite for ${open.name} no longer works.`)}
            say={say}
            about={planned}
          />
        </section>
      )}

      <section aria-labelledby={`${id}-people`} className={panel}>
        <h2 id={`${id}-people`} className="mb-3 text-lg font-semibold text-slate-900">
          At your school <span className="text-sm font-normal text-slate-600">{mine.people.length}</span>
        </h2>
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {mine.people.map((person) => (
            <Person
              key={person.user_id}
              person={person}
              isMe={person.user_id === mine.user_id}
              teaches={classes.filter((row) => row.teacher_id === person.user_id).map((row) => row.name)}
              busy={busy}
              change={change}
            />
          ))}
        </ul>
      </section>
    </div>
  )
}

function Person({ person, isMe, teaches, busy, change }: { person: SchoolPerson; isMe: boolean; teaches: string[]; busy: boolean; change: Change }) {
  const [open, setOpen] = useState<'manage' | 'remove' | null>(null)
  const runs = person.role === 'admin'
  // Teachers can make classes that aren't on the school's list
  const own = person.classes - teaches.length
  const list = own > 0 ? [...teaches, `${countOf(own, 'class', 'classes')} of ${isMe ? 'your' : 'their'} own`] : teaches

  const changeRole = async () => {
    await change(
      () => api.changeSchoolRole(person.user_id, runs ? 'teacher' : 'admin'),
      runs ? `${person.name} is no longer an administrator.` : `${person.name} can now run the school too.`
    )
    setOpen(null)
  }

  return (
    <li className="py-3.5">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1 text-sm text-slate-600 [overflow-wrap:anywhere]">
          <div className="text-base font-medium text-slate-900">
            {person.name}
            {isMe && <span className="font-normal text-slate-600"> (you)</span>}
            {runs && <AdministratorTag />}
          </div>
          <div>{list.length ? `Teaches ${list.join(', ')}. ${countOf(person.students, 'student', 'students')}.` : 'No classes yet'}</div>
          <div>{person.email}</div>
        </div>
        {!isMe && (
          <button type="button" aria-expanded={!!open} onClick={() => setOpen(open ? null : 'manage')} aria-label={open ? `Close ${person.name}` : `Manage ${person.name}`} className={plainButton}>
            {open ? 'Close' : 'Manage'}
          </button>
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
