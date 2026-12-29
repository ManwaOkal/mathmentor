import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { useAuth } from './auth/useAuth'

export interface SchoolPerson {
  user_id: string
  name: string
  email: string
  role: 'admin' | 'teacher'
  joined_at: string
  classes: number
  students: number
}

export interface SchoolInvite {
  invite_id: string
  name: string
  code: string
  expires_at: string
}

interface School {
  school_id: string
  name: string
}

export interface AdminSchool {
  school: School
  role: 'admin'
  user_id: string
  people: SchoolPerson[]
  invites: SchoolInvite[]
}

export type MySchool =
  | { school: null; is_student: boolean }
  | { school: School; role: 'teacher'; admins: { name: string; email: string }[] }
  | AdminSchool

export const inviteLink = (code: string) => `${window.location.origin}/school/join?code=${encodeURIComponent(code)}`

export const countOf = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

// Messages from the browser or the server software, rather than ones written for people
const TECHNICAL = /^(not found|method not allowed|failed to fetch|load failed|networkerror|request timeout|internal server error|bad gateway|service unavailable|http error|no authentication)/i

export function requestMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  return !message || TECHNICAL.test(message) ? "We couldn't reach MathMentor just now. Please try again in a minute." : message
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
