'use client'

import { Copy } from 'lucide-react'
import { SchoolInvite, copyText, dayOf, inviteLink, inviteMessage } from '@/lib/school'

const smallButton = 'px-3 py-2 text-sm font-medium rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
export const plainButton = `${smallButton} border-slate-200 text-slate-700 hover:bg-slate-50`
export const solidButton = `${smallButton} border-slate-900 bg-slate-900 text-white hover:bg-slate-800`
export const darkButton = 'px-5 py-2.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium min-h-[44px]'
export const dangerButton = `${smallButton} border-red-600 bg-red-600 text-white hover:bg-red-700`

interface InviteListProps {
  schoolName: string
  invites: SchoolInvite[]
  busy: boolean
  onCancel: (invite: SchoolInvite) => void
  /** Shows a short message, such as that a link was copied */
  say: (message: string) => void
  /** More about someone, such as the classes waiting for them */
  about?: (invite: SchoolInvite) => string
}

/** Links nobody has used yet, with ways to send each one. */
export default function InviteList({ schoolName, invites, busy, onCancel, say, about }: InviteListProps) {
  const copy = (invite: SchoolInvite) => copyText(inviteLink(invite.code), () => say(`Link copied. Send it to ${invite.name}.`))

  return (
    <ul className="divide-y divide-slate-100 border-t border-slate-100">
      {invites.map((invite) => {
        const message = encodeURIComponent(inviteMessage(schoolName, invite))
        const subject = encodeURIComponent(`Join ${schoolName} on MathMentor`)
        return (
          <li key={invite.invite_id} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex-1 min-w-[10rem]">
              <div className="font-medium text-slate-900 [overflow-wrap:anywhere]">
                {invite.name}
                {invite.role === 'admin' && <AdministratorTag />}
              </div>
              {about && <div className="text-sm text-slate-600 [overflow-wrap:anywhere]">{about(invite)}</div>}
              <div className="text-sm text-slate-600">Link works until {dayOf(invite.expires_at)}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => copy(invite)} aria-label={`Copy link for ${invite.name}`} className={`${plainButton} inline-flex items-center gap-2`}>
                <Copy className="w-4 h-4" />
                Copy link
              </button>
              <a href={`https://wa.me/?text=${message}`} target="_blank" rel="noopener noreferrer" aria-label={`Send ${invite.name} the link on WhatsApp`} className={plainButton}>WhatsApp</a>
              <a href={`mailto:?subject=${subject}&body=${message}`} aria-label={`Email ${invite.name} the link`} className={plainButton}>Email</a>
              <button type="button" disabled={busy} onClick={() => onCancel(invite)} aria-label={`Cancel invite for ${invite.name}`} className={plainButton}>
                Cancel
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function AdministratorTag() {
  return <span className="ml-2 inline-block text-xs font-medium text-slate-700 bg-slate-100 rounded px-2 py-0.5">Administrator</span>
}
