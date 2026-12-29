'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { User, Session, AuthError, AuthApiError } from '@supabase/supabase-js'
import { emailLink, supabase } from '../supabase'
import { UserProfile, UserRole } from './types'
import { getUserProfile } from './auth'

interface AuthContextType {
  user: User | null
  profile: UserProfile | null
  session: Session | null
  loading: boolean
  signUp: (email: string, password: string, name: string, returnTo?: string) => Promise<{ error: AuthError | null; needsEmail: boolean }>
  sendPasswordReset: (email: string) => Promise<{ error: AuthError | null }>
  resendConfirmation: (email: string, returnTo?: string) => Promise<{ error: AuthError | null }>
  refreshAccount: () => Promise<unknown>
  openResetLink: (token: string) => Promise<{ error: AuthError | null }>
  updatePassword: (password: string) => Promise<{ error: AuthError | null }>
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>
  signOut: () => Promise<void>
  updateProfile: (updates: Partial<UserProfile>) => Promise<{ error: Error | null }>
}

let confirmation: Promise<void> | undefined

/** Finishes creating the account of someone who opened the link in their confirmation email. Each link works once. */
function openConfirmLink() {
  confirmation ??= (async () => {
    if (emailLink.type !== 'email' || !emailLink.token) return
    try {
      const { error } = await supabase.auth.verifyOtp({ token_hash: emailLink.token, type: 'email' })
      emailLink.error = error && (error.code ?? 'unknown')
    } catch {
      emailLink.error = 'unknown'
    }
    // The link is used up, so it shouldn't be tried again if they reload the page
    if (!emailLink.error || emailLink.error === 'otp_expired') {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
  })()
  return confirmation
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [confirming, setConfirming] = useState(true)

  // Load user profile from public.users table
  const loadUserProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single()

      if (error && error.code !== 'PGRST116') { // PGRST116 = not found
        // Error occurred
        return null
      }

      return data
    } catch (error) {
      // Error occurred
      return null
    }
  }

  // Create user profile in public.users table
  const createUserProfile = async (userId: string, email: string, role: UserRole, name?: string) => {
    try {
      const { error } = await supabase
        .from('users')
        .insert({
          id: userId,
          email: email,
          name: name || email.split('@')[0],
        })

      if (error) {
        // Error occurred
        // If user already exists, that's okay
        if (error.code !== '23505') { // Unique violation
          throw error
        }
      }
    } catch (error) {
      // Error occurred
      throw error
    }
  }

  // The database normally makes the row in public.users. This is a fallback, so problems are ignored.
  // It waits for a moment because Supabase must not be called from inside its own sign-in events:
  // each would wait for the other, and the page would hang.
  const ensureProfileRow = (user: User) => {
    setTimeout(async () => {
      try {
        if (!(await loadUserProfile(user.id))) {
          await createUserProfile(user.id, user.email!, getUserProfile(user)?.role ?? UserRole.STUDENT, user.user_metadata?.name)
        }
      } catch {
        // The profile shown on the page comes from the sign-in itself
      }
    }, 0)
  }

  // Update user metadata with role
  const updateUserMetadata = async (userId: string, metadata: Record<string, any>) => {
    try {
      const { error } = await supabase.auth.updateUser({
        data: metadata
      })

      if (error) throw error
    } catch (error) {
      // Error occurred
      throw error
    }
  }

  useEffect(() => {
    let mounted = true

    // Check if Supabase is configured
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    
    if (!supabaseUrl || !supabaseKey) {

      setLoading(false)
      return
    }

    // Set a timeout to ensure loading doesn't hang forever
    const timeoutId = setTimeout(() => {
      if (mounted) {

        setLoading(false)
      }
    }, 5000) // 5 second timeout

    // Get initial session
    supabase.auth.getSession()
      .then(async ({ data: { session } }) => {
        clearTimeout(timeoutId)
        if (!mounted) return
        
        setSession(session)
        setUser(session?.user ?? null)
        
        if (session?.user) {
          // Always set profile from user metadata immediately (fast, non-blocking)
          const profileFromMetadata = getUserProfile(session.user)
          if (mounted) {
            setProfile(profileFromMetadata)
            setLoading(false) // Set loading false immediately - don't wait for DB
          }
          
          ensureProfileRow(session.user)
        } else {
          setProfile(null)
          if (mounted) {
            setLoading(false)
          }
        }
      })
      .catch((error) => {
        clearTimeout(timeoutId)
        // Error occurred
        if (mounted) {
          setLoading(false)
          setUser(null)
          setProfile(null)
          setSession(null)
        }
      })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return
      
      setSession(session)
      setUser(session?.user ?? null)
      setProfile(session?.user ? getUserProfile(session.user) : null)
      setLoading(false)
      if (session?.user) ensureProfileRow(session.user)
    })

    return () => {
      mounted = false
      clearTimeout(timeoutId)
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    openConfirmLink().then(() => setConfirming(false))

    // Opening a newer link in the same tab only changes the part after the #, so the page has to be loaded again
    const onNewLink = () => {
      if (window.location.hash.includes('token_hash=')) window.location.reload()
    }
    window.addEventListener('hashchange', onNewLink)
    return () => window.removeEventListener('hashchange', onNewLink)
  }, [])

  // Every account starts as a student's. Joining a school makes it a teacher's (016_schools.sql).
  // The database makes their profile (009_auto_create_user_profile.sql).
  const signUp = async (email: string, password: string, name: string, returnTo = '/login') => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { role: UserRole.STUDENT, name },
        emailRedirectTo: `${window.location.origin}${returnTo}`
      }
    })
    // If the email already has an account, Supabase sends nothing and doesn't call it an error
    if (data.user && !data.user.identities?.length) {
      return { error: new AuthApiError('User already registered', 422, 'user_already_exists'), needsEmail: false }
    }
    // Without a session, they have to open the link in their email first
    return { error, needsEmail: !error && !data.session }
  }

  const sendPasswordReset = (email: string) =>
    supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })

  const resendConfirmation = (email: string, returnTo = '/login') =>
    supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${window.location.origin}${returnTo}` } })

  // Fetches the account again, for when its role has just changed
  const refreshAccount = () => supabase.auth.refreshSession()

  // Signs in the person a password reset email was sent to. Each link works once.
  const openResetLink = (token: string) => supabase.auth.verifyOtp({ token_hash: token, type: 'recovery' })

  const updatePassword = (password: string) => supabase.auth.updateUser({ password })

  const signIn = async (
    email: string,
    password: string
  ): Promise<{ error: AuthError | null }> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        return { error }
      }

      // After successful sign in, wait a moment for session to be established
      // The onAuthStateChange handler will update the user/profile
      if (data.session?.user) {
        // Set user immediately from sign-in response
        setUser(data.session.user)
        setSession(data.session)
        const profileFromMetadata = getUserProfile(data.session.user)
        setProfile(profileFromMetadata)
        setLoading(false)
      }

      return { error: null }
    } catch (error) {
      return { error: error as AuthError }
    }
  }

  const signOut = async (): Promise<void> => {
    try {
      // Clear local state first
      setUser(null)
      setProfile(null)
      setSession(null)
      
      // Sign out from Supabase (this will trigger onAuthStateChange)
      const { error } = await supabase.auth.signOut({ scope: 'global' })
      if (error) {
        // Error occurred
        // Continue anyway to clear local storage
      }
      
      // Clear any persisted session data from localStorage
      if (typeof window !== 'undefined') {
        // Clear Supabase session from localStorage
        const keysToRemove: string[] = []
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i)
          if (key && (key.startsWith('sb-') || key.includes('supabase.auth'))) {
            keysToRemove.push(key)
          }
        }
        keysToRemove.forEach(key => {
          try {
            localStorage.removeItem(key)
          } catch (e) {

          }
        })
        
        // Also try to clear sessionStorage
        try {
          sessionStorage.clear()
        } catch (e) {

        }
      }
      
      // Wait a bit for the auth state change to propagate
      await new Promise(resolve => setTimeout(resolve, 100))
    } catch (error) {
      // Error occurred
      // Even if there's an error, clear local state and storage
      setUser(null)
      setProfile(null)
      setSession(null)
      if (typeof window !== 'undefined') {
        try {
          const keysToRemove: string[] = []
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i)
            if (key && (key.startsWith('sb-') || key.includes('supabase.auth'))) {
              keysToRemove.push(key)
            }
          }
          keysToRemove.forEach(key => localStorage.removeItem(key))
        } catch (e) {

        }
      }
      throw error
    }
  }

  const updateProfile = async (
    updates: Partial<UserProfile>
  ): Promise<{ error: Error | null }> => {
    if (!user) {
      return { error: new Error('No user logged in') }
    }

    try {
      // Update user metadata
      const metadataUpdates: Record<string, any> = {}
      if (updates.name) metadataUpdates.name = updates.name
      if (updates.role) metadataUpdates.role = updates.role
      if (updates.avatar_url) metadataUpdates.avatar_url = updates.avatar_url
      if (updates.classroom_ids) metadataUpdates.classroom_ids = updates.classroom_ids
      if (updates.preferences) metadataUpdates.preferences = updates.preferences

      if (Object.keys(metadataUpdates).length > 0) {
        await updateUserMetadata(user.id, metadataUpdates)
      }

      // Update public.users table
      const dbUpdates: Record<string, any> = {}
      if (updates.name) dbUpdates.name = updates.name

      if (Object.keys(dbUpdates).length > 0) {
        const { error } = await supabase
          .from('users')
          .update(dbUpdates)
          .eq('id', user.id)

        if (error) throw error
      }

      // Reload profile
      const updatedProfile = await loadUserProfile(user.id)
      if (updatedProfile && user) {
        setProfile(getUserProfile(user))
      }

      return { error: null }
    } catch (error) {
      // Error occurred
      return { error: error as Error }
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        loading: loading || confirming,
        signUp,
        sendPasswordReset,
        resendConfirmation,
        refreshAccount,
        openResetLink,
        updatePassword,
        signIn,
        signOut,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

