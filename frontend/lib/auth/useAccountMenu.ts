'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Building2, LogOut, School, type LucideIcon } from 'lucide-react'
import { useAuth } from './useAuth'
import { UserRole } from './types'

export interface AccountMenuItem {
  label: string
  icon: LucideIcon
  onSelect: () => void
  disabled?: boolean
}

/** What a signed-in person can choose under their name. Small screens show it in the Navbar menu, wider ones in Auth. */
export function useAccountMenu(): AccountMenuItem[] {
  const { user, profile, signOut } = useAuth()
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)

  const handleSignOut = async () => {
    if (signingOut) return // Prevent double-clicks

    try {
      setSigningOut(true)
      await signOut()
      // Small delay to ensure state is cleared
      await new Promise(resolve => setTimeout(resolve, 200))
      // Redirect to homepage with a parameter to prevent auto-login
      window.location.href = '/?logged_out=true'
    } catch (err) {
      // Even if there's an error, clear storage and redirect
      Object.keys(localStorage)
        .filter((key) => key.startsWith('sb-') || key.includes('supabase'))
        .forEach((key) => localStorage.removeItem(key))
      setTimeout(() => {
        window.location.href = '/?logged_out=true'
      }, 500)
    } finally {
      setSigningOut(false)
    }
  }

  if (!user || !profile) return []
  const isAdmin = profile.role === UserRole.ADMIN
  return [
    ...(isAdmin ? [{ label: 'Manage schools', icon: Building2, onSelect: () => router.push('/admin') }] : []),
    ...(isAdmin || profile.role === UserRole.TEACHER ? [{ label: 'My school', icon: School, onSelect: () => router.push('/school') }] : []),
    { label: signingOut ? 'Signing out...' : 'Sign out', icon: LogOut, onSelect: handleSignOut, disabled: signingOut },
  ]
}
