'use client'

import { useEffect, useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import AccountForm, { AccountMode, MIN_PASSWORD, PASSWORDS_DIFFER, inputClass, submitClass } from '@/components/AccountForm'
import { useAuth } from '@/lib/auth/useAuth'
import { authMessage } from '@/lib/auth/messages'
import { emailLink } from '@/lib/supabase'
import { UserRole } from '@/lib/auth/types'

/** Where the link in a password reset email leads. */
export default function ResetPasswordPage() {
  const router = useRouter()
  const id = useId()
  const { user, profile, loading, openResetLink, updatePassword } = useAuth()
  const [mode, setMode] = useState<AccountMode>('forgot')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // The link is only used up when they save. Some email scanners open links to check them, and would use it first.
  const [opened, setOpened] = useState(!emailLink.token)
  const [expired, setExpired] = useState(!!emailLink.error)
  const canChange = emailLink.type === 'recovery' && !expired && (emailLink.token || user)

  // Opening a newer link in the same tab only changes the part after the #, so the page has to be loaded again
  useEffect(() => {
    const onNewLink = () => {
      if (window.location.hash.includes('token_hash=')) window.location.reload()
    }
    window.addEventListener('hashchange', onNewLink)
    return () => window.removeEventListener('hashchange', onNewLink)
  }, [])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (password.length < MIN_PASSWORD) return setError(`Please use at least ${MIN_PASSWORD} characters.`)
    if (password !== again) return setError(PASSWORDS_DIFFER)
    setError('')
    setBusy(true)
    if (emailLink.token && !opened) {
      const { error: problem } = await openResetLink(emailLink.token)
      if (problem) {
        if (problem.code === 'otp_expired') setExpired(true)
        else setError(authMessage(problem))
        setBusy(false)
        return
      }
      setOpened(true)
    }
    const { error: problem } = await updatePassword(password)
    if (problem) {
      setError(authMessage(problem))
      setBusy(false)
      return
    }
    router.push(profile?.role === UserRole.TEACHER || profile?.role === UserRole.ADMIN ? '/teacher' : '/student')
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar rightContent={<Link href="/login" className="text-sm font-medium text-slate-700 hover:text-slate-900">Sign In</Link>} />
      <div className="flex items-center justify-center min-h-[calc(100vh-56px)] px-4 py-12">
        <div className="w-full max-w-md">
          <h1 className="text-3xl font-bold text-slate-900 mb-6 text-center">
            {canChange || loading ? 'Choose a New Password' : 'Reset Your Password'}
          </h1>
          <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-6 sm:p-8">
            {loading ? (
              <p className="text-slate-600 text-center">Loading...</p>
            ) : canChange ? (
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
                )}
                {opened && user && <p className="text-sm text-slate-600 break-words">For {user.email}</p>}
                <div>
                  <label htmlFor={`${id}-new`} className="block text-sm font-medium text-slate-700 mb-2">New Password</label>
                  <input id={`${id}-new`} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required className={inputClass} />
                  <p className="mt-1.5 text-xs text-slate-500">Use at least {MIN_PASSWORD} characters</p>
                </div>
                <div>
                  <label htmlFor={`${id}-again`} className="block text-sm font-medium text-slate-700 mb-2">Confirm New Password</label>
                  <input id={`${id}-again`} type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required className={inputClass} />
                </div>
                <button type="submit" disabled={busy} className={submitClass}>{busy ? 'Please wait...' : 'Save New Password'}</button>
              </form>
            ) : (
              <AccountForm
                mode={mode}
                onModeChange={(next) => (next === 'forgot' ? setMode(next) : router.push('/login'))}
                notice={expired ? 'This link has expired or was already used. Enter your email to get a new one.' : undefined}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
