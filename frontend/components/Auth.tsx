'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { LogIn, LogOut, School, User, ChevronDown } from 'lucide-react'
import { useAuth } from '../lib/auth/useAuth'
import { UserRole } from '../lib/auth/types'
import AccountForm, { ACCOUNT_TITLES, AccountMode } from './AccountForm'

export default function Auth() {
  const { user, profile, signOut, loading } = useAuth()
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  // Listen for custom event to open auth modal
  useEffect(() => {
    const handleOpenAuth = (event: Event) => {
      setMode((event as CustomEvent<{ mode?: AccountMode } | null>).detail?.mode ?? 'signin')
      setIsOpen(true)
      setJustLoggedIn(false) // Reset flag when opening modal
    }

    window.addEventListener('openAuth' as any, handleOpenAuth as EventListener)
    return () => {
      window.removeEventListener('openAuth' as any, handleOpenAuth as EventListener)
    }
  }, [])
  const [mode, setMode] = useState<AccountMode>('signin')
  const [logoutLoading, setLogoutLoading] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [justLoggedIn, setJustLoggedIn] = useState(false)
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, right: 0 })

  const handleLogout = async () => {
    if (logoutLoading) return // Prevent double-clicks
    
    try {
      setLogoutLoading(true)
      setDropdownOpen(false)
      setIsOpen(false)
      // Sign out
      await signOut()
      // Small delay to ensure state is cleared
      await new Promise(resolve => setTimeout(resolve, 200))
      // Redirect to homepage with a parameter to prevent auto-login
      window.location.href = '/?logged_out=true'
    } catch (err) {
      // Even if there's an error, try to redirect and clear storage
      if (typeof window !== 'undefined') {
        const keysToRemove: string[] = []
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i)
          if (key && (key.startsWith('sb-') || key.includes('supabase'))) {
            keysToRemove.push(key)
          }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key))
      }
      setTimeout(() => {
        window.location.href = '/?logged_out=true'
      }, 500)
    } finally {
      setLogoutLoading(false)
    }
  }

  // Redirect after successful login
  useEffect(() => {
    // Only redirect if we just logged in and modal is closed
    if (justLoggedIn && !loading && user && !isOpen) {
      // If profile exists, redirect immediately
      if (profile) {
        setJustLoggedIn(false) // Reset flag
        if (profile.role === UserRole.TEACHER || profile.role === UserRole.ADMIN) {
          router.push('/teacher')
        } else if (profile.role === UserRole.STUDENT) {
          router.push('/student')
        }
      } else {
        // If profile doesn't exist yet, check metadata for role
        const roleFromMetadata = user.user_metadata?.role
        if (roleFromMetadata === 'teacher' || roleFromMetadata === 'admin') {
          setJustLoggedIn(false) // Reset flag
          router.push('/teacher')
        } else if (roleFromMetadata === 'student' || !roleFromMetadata) {
          // Default to student if no role specified
          setJustLoggedIn(false) // Reset flag
          router.push('/student')
        }
      }
    }
  }, [justLoggedIn, user, profile, loading, isOpen, router])

  // Calculate dropdown position and close when clicking outside
  useEffect(() => {
    if (!user || !profile) return
    
    const updatePosition = () => {
      if (buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect()
        setDropdownPosition({
          top: rect.bottom + 4,
          right: window.innerWidth - rect.right
        })
      }
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node) &&
          buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
        setDropdownOpen(false)
      }
    }

    if (dropdownOpen) {
      updatePosition()
      window.addEventListener('resize', updatePosition)
      window.addEventListener('scroll', updatePosition, true)
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [dropdownOpen, user, profile])

  if (loading) {
    return (
      <div className="hidden md:flex items-center space-x-2">
        <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin"></div>
      </div>
    )
  }

  if (user && profile) {
    return (
      <>
        <div className="relative inline-block">
          <button
            ref={buttonRef}
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors group opacity-90 hover:opacity-100"
            style={{ minHeight: '2rem' }}
          >
            {/* User info with integrated badge - reduced prominence */}
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
                <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" />
              </div>
              <span className="hidden sm:inline text-sm font-medium text-slate-700 max-w-[100px] truncate leading-none">
                {profile.name}
              </span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 transition-transform duration-200 flex-shrink-0 ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Dropdown menu - rendered via portal */}
        {dropdownOpen && typeof window !== 'undefined' && createPortal(
          <div 
            ref={dropdownRef}
            className="fixed w-56 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-[9999]"
            style={{ 
              top: `${dropdownPosition.top}px`,
              right: `${dropdownPosition.right}px`
            }}
          >
            <div className="px-4 py-3 border-b border-slate-100 sm:hidden">
              <span className="text-sm font-medium text-slate-900">{profile.name}</span>
            </div>
            {profile.role === UserRole.TEACHER && (
              <button
                onClick={() => {
                  setDropdownOpen(false)
                  router.push('/school')
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <School className="w-4 h-4" />
                <span>My school</span>
              </button>
            )}
            <button
              onClick={handleLogout}
              disabled={logoutLoading}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <LogOut className="w-4 h-4" />
              <span>{logoutLoading ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>,
          document.body
        )}
      </>
    )
  }

  return (
    <div>
      {/* On small screens, Sign In is in the Navbar menu */}
      <div className="hidden md:flex items-center gap-3">
        <button
          onClick={() => {
            setMode('signin')
            setIsOpen(true)
          }}
          className="px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-all text-sm font-medium shadow-sm hover:shadow-md"
        >
          Sign In
        </button>
      </div>
      {isOpen && typeof window !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999] overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsOpen(false)
            }
          }}
        >
          <div className="min-h-full flex items-center justify-center p-4 sm:p-6">
            <div 
              className="bg-white rounded-xl sm:rounded-2xl shadow-2xl border border-slate-200 p-5 sm:p-6 md:p-8 w-full max-w-md my-8 relative"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex justify-between items-center mb-5 sm:mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                {ACCOUNT_TITLES[mode].title}
              </h2>
              <button
                onClick={() => {
                  setIsOpen(false)
                  setJustLoggedIn(false) // Reset flag when closing modal manually
                }}
                className="text-slate-400 hover:text-slate-600 transition-colors text-xl sm:text-2xl leading-none w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-full hover:bg-slate-100"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <AccountForm
              mode={mode}
              onModeChange={setMode}
              onSignedIn={() => {
                setJustLoggedIn(true)
                setIsOpen(false)
              }}
            />
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}
