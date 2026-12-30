import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { useAuth } from './auth/useAuth'

export interface SchoolPerson {
  user_id: string
  name: string
  email: string
  role: 'admin' | 'teacher'
  joined_at: string
  /** The ones they have made, by name */
  classes: { classroom_id: string; name: string; students: number }[]
}

export interface SchoolInvite {
  invite_id: string
  name: string
  /** What the person becomes when they use the link */
  role: 'admin' | 'teacher'
  code: string
  expires_at: string
}

interface School {
  school_id: string
  name: string
}

export interface AdminSchool {
  school: School & { join_code: string }
  role: 'admin'
  user_id: string
  people: SchoolPerson[]
  students: number
  invites: SchoolInvite[]
}

export type MySchool =
  | { school: null; is_student: boolean }
  | { school: School; role: 'teacher'; admins: { name: string; email: string }[] }
  | AdminSchool

/** A school a student has joined, with the classes they can pick from */
export interface StudentSchool extends School {
  classes: { classroom_id: string; name: string; teacher: string; joined: boolean }[]
}

/** A school as the site administrator sees it */
export interface ListedSchool extends School {
  created_at: string
  people: number
  admins: { name: string; email: string }[]
  invites: Omit<SchoolInvite, 'role'>[]
}

/** What someone sees when they open an invite link */
export interface OpenedInvite {
  school_id: string
  school_name: string
  name: string
  role: 'admin' | 'teacher'
}

export const inviteLink = (code: string) => `${window.location.origin}/school/join?code=${encodeURIComponent(code)}`

export const dayOf = (time: string) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

export const inviteMessage = (schoolName: string, invite: SchoolInvite) =>
  `Hello ${invite.name}, ${
    invite.role === 'admin' ? `${schoolName} is ready on MathMentor. Use this link to run it and invite your teachers` : `join ${schoolName} on MathMentor as a teacher`
  }: ${inviteLink(invite.code)}\n\nThe link works once, until ${dayOf(invite.expires_at)}.`

export const studentMessage = (school: AdminSchool['school']) =>
  `Join ${school.name} on MathMentor:\n\n1. Create a student account at ${window.location.origin}\n2. Enter the code ${school.join_code}\n3. Pick your class`

/** Copies some text, or shows it when the browser won't. */
export async function copyText(text: string, done: () => void) {
  try {
    await navigator.clipboard.writeText(text)
    done()
  } catch {
    window.prompt('Copy this:', text)
  }
}

export const countOf = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

// Messages from the browser or the server software, rather than ones written for people
const TECHNICAL = /^(not found|method not allowed|failed to fetch|load failed|networkerror|request timeout|internal server error|bad gateway|service unavailable|http error|no authentication)/i

export function requestMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  return !message || TECHNICAL.test(message) ? "We couldn't reach MathMentor just now. Please try again in a minute." : message
}

/** Makes a change, then says `done`. False if it didn't work. */
export type Change = (request: () => Promise<unknown>, done: string) => Promise<boolean>

/** Makes one change at a time, then shows things as they now are. */
export function useChange(reload: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [toast, say] = useState('')
  const closeToast = useCallback(() => say(''), [])

  const change: Change = async (request, done) => {
    setError('')
    setBusy(true)
    try {
      await request()
      await reload()
      say(done)
      return true
    } catch (problem) {
      setError(requestMessage(problem))
      // Part of it may have worked, or someone else got there first
      await reload()
      return false
    } finally {
      setBusy(false)
    }
  }

  return { change, busy, error, toast, say, closeToast }
}

/** The signed-in person's school. `mine` is null until it has loaded. */
export function useMySchool() {
  const { user } = useAuth()
  const userId = user?.id
  const [mine, setMine] = useState<MySchool | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setError('')
    try {
      setMine(await api.getMySchool())
    } catch (problem) {
      setError(requestMessage(problem))
    }
  }, [])

  useEffect(() => {
    setMine(null)
    if (userId) reload()
  }, [userId, reload])

  return { mine, error, reload }
}
