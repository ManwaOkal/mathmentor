import { useEffect } from 'react'
import type { Session } from '@supabase/supabase-js'

/**
 * Keeps a page up to date while it is on screen, and when someone comes back to it.
 *
 * Supabase stops renewing the sign-in of a page in the background, so after an hour the server refuses it.
 * Coming back renews it, and the page then loads with the new session. Until that arrives, there is no use asking.
 */
export function useRefresh(refresh: () => void, every: number, session: Session | null) {
  useEffect(() => {
    if (!session) return
    const refreshIfVisible = () => {
      const expired = session.expires_at !== undefined && session.expires_at * 1000 <= Date.now()
      if (!document.hidden && !expired) refresh()
    }
    const timer = setInterval(refreshIfVisible, every)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [refresh, every, session])
}
