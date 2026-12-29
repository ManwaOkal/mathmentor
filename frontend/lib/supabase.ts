import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

if (!supabaseUrl || !supabaseAnonKey) {

}

// Links in our emails lead back here with a result after the #. Read it before the client below clears it.
const linkParams = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.hash.slice(1))
export const emailLink = { type: linkParams.get('type'), error: linkParams.get('error_code'), token: linkParams.get('token_hash') }

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
})

