'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth/useAuth'
import { UserRole } from '@/lib/auth/types'
import Navbar from '@/components/Navbar'
import { BookOpen, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

function LoginContent() {
  const router = useRouter()
  // Self sign-up is disabled: new accounts are created by the MathMentor team
  const { user, profile, signIn, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [error, setError] = useState('')

  // Redirect if already logged in
  useEffect(() => {
    if (!loading && user) {
      // If profile exists, redirect immediately
      if (profile) {
        if (profile.role === UserRole.TEACHER || profile.role === UserRole.ADMIN) {
          router.push('/teacher')
        } else {
          router.push('/student')
        }
      } else {
        // If user exists but profile doesn't, check metadata for role
        const roleFromMetadata = user.user_metadata?.role
        if (roleFromMetadata === 'teacher' || roleFromMetadata === 'admin') {
          router.push('/teacher')
        } else if (roleFromMetadata === 'student') {
          router.push('/student')
        }
        // If no role in metadata, wait a bit for profile to load
      }
    }
  }, [user, profile, loading, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setAuthLoading(true)

    try {
      const { error: signInError } = await signIn(email, password)
      if (signInError) {
        setError(signInError.message || 'Failed to sign in')
        return
      }
      // Success - redirect is handled in useEffect once auth state updates
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setAuthLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <div className="mt-3 text-slate-600">Loading...</div>
        </div>
      </div>
    )
  }

  // Don't render if already logged in (redirect is happening)
  if (user && profile) {
    return null
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar
        rightContent={
          <Link 
            href="/"
            className="text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Home</span>
            <span className="sm:hidden">Back</span>
          </Link>
        }
      />

      <div className="flex items-center justify-center min-h-[calc(100vh-56px)] px-4 py-12">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <BookOpen className="w-8 h-8 text-slate-700" />
              <span className="text-2xl font-semibold text-slate-900">MathMentor</span>
            </div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">
              Welcome Back
            </h1>
            <p className="text-slate-600">
              Sign in to continue to your portal
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-6 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base text-gray-900"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base text-gray-900"
                  placeholder="••••••••"
                />
              </div>

              <p className="text-sm text-gray-600 pt-2">
                Don&apos;t have an account? New accounts are created by the MathMentor team.{' '}
                <a
                  href="mailto:careyokal@gmail.com?subject=MathMentor%20account%20request"
                  className="font-medium text-blue-600 hover:text-blue-700"
                >
                  Contact us
                </a>{' '}
                to request access.
              </p>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-slate-900 text-white py-3 px-4 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-base"
              >
                {authLoading ? 'Loading...' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <div className="mt-3 text-slate-600">Loading...</div>
        </div>
      </div>
    }>
      <LoginContent />
    </Suspense>
  )
}

