'use client'

import { useEffect, useId, useState } from 'react'
import Link from 'next/link'
import { MailCheck } from 'lucide-react'
import { useAuth } from '@/lib/auth/useAuth'
import { authMessage } from '@/lib/auth/messages'

export type AccountMode = 'signin' | 'signup' | 'forgot'

export const ACCOUNT_TITLES: Record<AccountMode, { title: string; subtitle: string }> = {
  signin: { title: 'Welcome Back', subtitle: 'Sign in to continue to your portal' },
  signup: { title: 'Create a Student Account', subtitle: "Then enter your school's code to join your class" },
  forgot: { title: 'Reset Your Password', subtitle: "We'll email you a link to choose a new one" }
}

export const MIN_PASSWORD = 8
export const PASSWORDS_DIFFER = "The two passwords don't match."
const BUTTONS: Record<AccountMode, string> = { signin: 'Sign In', signup: 'Create Account', forgot: 'Send Reset Link' }

export const inputClass =
  'w-full px-4 py-2.5 sm:py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 text-base text-slate-900 placeholder:text-slate-400 transition-all'
export const submitClass =
  'w-full bg-slate-900 text-white py-3 px-4 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-base font-medium min-h-[44px]'
const linkClass = 'font-medium text-slate-900 underline hover:text-slate-700 py-1'

interface AccountFormProps {
  mode: AccountMode
  onModeChange: (mode: AccountMode) => void
  onSignedIn?: () => void
  notice?: string
  /** For people opening an invite link from a school */
  forSchool?: boolean
  /** For the school sign-in page, where new people need an invite link */
  inviteOnly?: boolean
  /** Where the link in a confirmation email leads */
  returnTo?: string
  initialName?: string
}

/** Sign in, create an account, or ask for a password reset. */
export default function AccountForm({ mode, onModeChange, onSignedIn, notice, forSchool, inviteOnly, returnTo, initialName }: AccountFormProps) {
  const { signIn, signUp, sendPasswordReset, resendConfirmation } = useAuth()
  const id = useId()
  const [name, setName] = useState(initialName ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(notice ?? '')
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [sent, setSent] = useState<'confirm' | 'reset' | null>(null)
  const [justSent, setJustSent] = useState(false)

  // Supabase sends at most one email a minute to the same person
  useEffect(() => {
    if (!justSent) return
    const timer = setTimeout(() => setJustSent(false), 60000)
    return () => clearTimeout(timer)
  }, [justSent])

  const switchTo = (next: AccountMode) => {
    setError('')
    setPassword('')
    setAgain('')
    setUnconfirmed(false)
    setSent(null)
    onModeChange(next)
  }

  /** Runs one request, showing its error if it has one. True if it worked. */
  const run = async (request: () => Promise<{ error: unknown }>) => {
    setError('')
    setBusy(true)
    try {
      const { error: problem } = await request()
      if (problem) {
        setError(authMessage(problem))
        setUnconfirmed((problem as { code?: string }).code === 'email_not_confirmed')
      }
      return !problem
    } catch (problem) {
      setError(authMessage(problem))
      return false
    } finally {
      setBusy(false)
    }
  }

  const send = async (kind: 'confirm' | 'reset') => {
    const request = () => (kind === 'confirm' ? resendConfirmation(email.trim(), returnTo) : sendPasswordReset(email.trim()))
    if (await run(request)) {
      setSent(kind)
      setJustSent(true)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (mode === 'forgot') return send('reset')
    if (mode === 'signin') {
      if (await run(() => signIn(email.trim(), password))) onSignedIn?.()
      return
    }

    if (!name.trim()) return setError('Please enter your name.')
    if (password.length < MIN_PASSWORD) return setError(`Please use at least ${MIN_PASSWORD} characters for your password.`)
    if (password !== again) return setError(PASSWORDS_DIFFER)
    let needsEmail = false
    const worked = await run(async () => {
      const result = await signUp(email.trim(), password, name.trim(), returnTo)
      needsEmail = result.needsEmail
      return result
    })
    if (!worked) return
    if (needsEmail) {
      setSent('confirm')
      setJustSent(true)
    } else {
      onSignedIn?.()
    }
  }

  const alert = error && (
    <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
      {error}
      {unconfirmed && (
        <button type="button" onClick={() => send('confirm')} disabled={busy} className="block mt-1 py-1 font-medium underline">
          Send the link again
        </button>
      )}
    </div>
  )

  if (sent) {
    return (
      <div className="space-y-4 text-center" role="status">
        <MailCheck className="w-10 h-10 mx-auto text-slate-700" />
        <h3 className="text-lg font-semibold text-slate-900">Check your email</h3>
        <p className="text-sm sm:text-base text-slate-600 break-words">
          {sent === 'confirm' ? (
            <>We sent a link to <strong>{email}</strong>. Open it to finish creating your account.</>
          ) : (
            <>If <strong>{email}</strong> has an account, we sent it a link to choose a new password.</>
          )}{' '}
          If you can&apos;t see it, check your spam folder.
        </p>
        {alert}
        <button type="button" onClick={() => send(sent)} disabled={busy || justSent} className={submitClass}>
          {justSent ? 'Sent. You can ask again in a minute' : 'Send it again'}
        </button>
        <button type="button" onClick={() => switchTo('signin')} className={`text-sm ${linkClass}`}>
          Back to sign in
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
      {mode === 'signup' && (
        <div>
          <label htmlFor={`${id}-name`} className="block text-sm font-medium text-slate-700 mb-2">Full Name</label>
          <input id={`${id}-name`} type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} className={inputClass} placeholder="Your name" />
        </div>
      )}

      <div>
        <label htmlFor={`${id}-email`} className="block text-sm font-medium text-slate-700 mb-2">Email</label>
        <input id={`${id}-email`} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} placeholder="you@example.com" />
      </div>

      {mode !== 'forgot' && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor={`${id}-password`} className="block text-sm font-medium text-slate-700">Password</label>
            {mode === 'signin' && (
              <button type="button" onClick={() => switchTo('forgot')} className={`text-sm ${linkClass}`}>Forgot password?</button>
            )}
          </div>
          <input
            id={`${id}-password`}
            type="password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className={inputClass}
            placeholder="••••••••"
          />
          {mode === 'signup' && <p className="mt-1.5 text-xs text-slate-500">Use at least {MIN_PASSWORD} characters</p>}
        </div>
      )}

      {mode === 'signup' && (
        <div>
          <label htmlFor={`${id}-again`} className="block text-sm font-medium text-slate-700 mb-2">Confirm Password</label>
          <input
            id={`${id}-again`}
            type="password"
            autoComplete="new-password"
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            required
            className={inputClass}
            placeholder="••••••••"
          />
        </div>
      )}

      {/* Beside the button, so it's on screen on a phone too */}
      {alert}

      <button type="submit" disabled={busy} className={submitClass}>
        {busy ? 'Please wait...' : BUTTONS[mode]}
      </button>

      <div className="text-sm text-slate-600 text-center space-y-1">
        {mode === 'signin' && inviteOnly ? (
          <>
            <p>New here? Open the invite link you were sent.</p>
            <p>
              Student or teacher? <Link href="/login" className={linkClass}>Sign in here</Link>
            </p>
          </>
        ) : mode === 'signin' ? (
          <p>
            {forSchool ? 'New to MathMentor?' : 'New student?'}{' '}
            <button type="button" onClick={() => switchTo('signup')} className={linkClass}>Create an account</button>
          </p>
        ) : (
          <p>
            {mode === 'signup' ? 'Already have an account? ' : 'Remembered it? '}
            <button type="button" onClick={() => switchTo('signin')} className={linkClass}>Sign in</button>
          </p>
        )}
        {mode === 'signup' && (
          <p>
            Forgot your password?{' '}
            <button type="button" onClick={() => switchTo('forgot')} className={linkClass}>Reset it</button>
          </p>
        )}
        {mode !== 'forgot' && !forSchool && !inviteOnly && (
          <p>New teacher? Open the invite link from your school.</p>
        )}
        {mode === 'signin' && !forSchool && !inviteOnly && (
          <p>
            Run a school? <Link href="/school" className={linkClass}>School sign in</Link>
          </p>
        )}
      </div>
    </form>
  )
}
