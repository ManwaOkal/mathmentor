'use client'

import { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, School } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Auth from '@/components/Auth'
import { useAuth } from '@/lib/auth/useAuth'

interface SchoolCardProps {
  title: string
  subtitle?: ReactNode
  children?: ReactNode
}

/** The page around each step of setting up or joining a school. */
export default function SchoolCard({ title, subtitle, children }: SchoolCardProps) {
  const { user } = useAuth()
  return (
    <div className="min-h-screen bg-white">
      <Navbar
        rightContent={user ? <Auth /> : (
          <Link href="/" className="text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Home</span>
            <span className="sm:hidden">Back</span>
          </Link>
        )}
      />
      <div className="flex items-center justify-center min-h-[calc(100vh-6rem)] px-4 py-10">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <School className="w-9 h-9 text-slate-700 mx-auto mb-4" />
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2 [overflow-wrap:anywhere]">{title}</h1>
            {subtitle && <p className="text-slate-600">{subtitle}</p>}
          </div>
          {children && <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-6 sm:p-8">{children}</div>}
        </div>
      </div>
    </div>
  )
}

export function SchoolLoading() {
  return (
    <div className="min-h-screen bg-white flex items-center justify-center" role="status">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <div className="mt-3 text-slate-600">Loading...</div>
      </div>
    </div>
  )
}

export function Problem({ children }: { children: ReactNode }) {
  return <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{children}</div>
}

/** Says which account is signed in, and what happens to it if it belongs to a student. */
export function AccountNote({ isStudent }: { isStudent: boolean }) {
  const { user, signOut } = useAuth()
  return (
    <div className="space-y-3 text-sm text-slate-600">
      {isStudent && (
        <p className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-lg">
          This account is in a class as a student. If you go on, it becomes a teacher account and you won&apos;t see those lessons any more. To keep them, use a different account.
        </p>
      )}
      <p className="text-center [overflow-wrap:anywhere]">
        Signed in as {user?.email}.{' '}
        <button type="button" onClick={() => signOut()} className="font-medium text-slate-900 underline hover:text-slate-700 py-1">
          Use a different account
        </button>
      </p>
    </div>
  )
}
