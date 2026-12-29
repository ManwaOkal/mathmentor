'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth/useAuth'
import { UserRole } from '@/lib/auth/types'
import Navbar from '@/components/Navbar'
import AccountForm, { ACCOUNT_TITLES, AccountMode } from '@/components/AccountForm'
import { emailLink } from '@/lib/supabase'
import { BookOpen, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

function LoginContent() {
  const router = useRouter()
  const { user, profile, loading } = useAuth()
  const [mode, setMode] = useState<AccountMode>('signin')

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
              {ACCOUNT_TITLES[mode].title}
            </h1>
            <p className="text-slate-600">
              {ACCOUNT_TITLES[mode].subtitle}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-6 sm:p-8">
            <AccountForm
              mode={mode}
              onModeChange={setMode}
              notice={emailLink.error ? 'This link has expired or was already used. Try signing in, and we can send you a new one.' : undefined}
            />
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

