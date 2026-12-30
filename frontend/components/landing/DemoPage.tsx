'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronUp } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Auth from '@/components/Auth'
import { useAuth } from '@/lib/auth/useAuth'
import { UserRole } from '@/lib/auth/types'
import DemoSteps, { type DemoStep } from './DemoSteps'
import { Backdrop, StickyNote, type Note } from './MathDecor'

interface DemoPageProps {
  title: string
  /** The page opens at step 1, and only screen readers and search engines get the title */
  titleHidden?: boolean
  /** Only for what the title and the steps don't say */
  intro?: string
  /** The sticky note on the right of the title, and one on the left where step 1 isn't close below it */
  notes?: [Note, Note?]
  steps: DemoStep[]
  /** Anything that goes under the title */
  children?: React.ReactNode
}

/** The public pages for teachers, students and schools: a title, then steps with a demo each. */
export default function DemoPage({ title, titleHidden, intro, notes, steps, children }: DemoPageProps) {
  const { user, profile, loading } = useAuth()
  const router = useRouter()
  const [showScrollTop, setShowScrollTop] = useState(false)

  // Handle scroll to top button visibility
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Redirect logged-in users to their respective portals
  useEffect(() => {
    if (!loading && user && profile) {
      if (profile.role === UserRole.STUDENT || profile.role === UserRole.ADMIN) {
        router.push('/student')
      } else if (profile.role === UserRole.TEACHER) {
        router.push('/teacher')
      }
    } else if (!loading && user && !profile) {
      // If user exists but profile is still loading, check metadata
      const roleFromMetadata = user.user_metadata?.role
      if (roleFromMetadata === 'student' || roleFromMetadata === 'admin') {
        router.push('/student')
      } else if (roleFromMetadata === 'teacher') {
        router.push('/teacher')
      }
    }
  }, [loading, user, profile, router])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 relative overflow-hidden">
      <Backdrop>
        {notes && (
          <div className="hidden xl:block">
            <StickyNote note={notes[0]} className="absolute right-4 top-32 rotate-6 2xl:right-14" />
            {notes[1] && <StickyNote note={notes[1]} className="absolute left-4 top-44 -rotate-6 2xl:left-12" />}
          </div>
        )}
      </Backdrop>

      <Navbar rightContent={<Auth />} />

      {/* Hero Section */}
      {titleHidden ? (
        <h1 className="sr-only">{title}</h1>
      ) : (
        <section className="relative pt-16 sm:pt-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto text-center relative z-10">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold text-[#1f1f1f] leading-tight tracking-tight">
              {title}
            </h1>
            {intro && (
              <p className="mt-6 text-xl sm:text-2xl text-slate-700 max-w-2xl mx-auto leading-relaxed">
                {intro}
              </p>
            )}
            {children}
          </div>
        </section>
      )}

      <section className="relative pt-16 sm:pt-20 pb-24 sm:pb-32 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto relative z-10">
          <DemoSteps steps={steps} />
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 lg:px-8 bg-[#1f1f1f] text-white border-t border-slate-800">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8">
            <a href="mailto:careyokal@gmail.com" className="text-sm text-[#a3a3a3] hover:text-white transition-colors">Contact</a>
            <span className="hidden sm:inline text-[#a3a3a3]">•</span>
            <a href="/founder" className="text-sm text-[#a3a3a3] hover:text-white transition-colors">About the Founder</a>
            <span className="hidden sm:inline text-[#a3a3a3]">•</span>
            <span className="text-xs sm:text-sm text-[#a3a3a3]">© {new Date().getFullYear()} MathMentor. All rights reserved.</span>
          </div>
        </div>
      </footer>

      {/* Scroll to Top Button */}
      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-8 right-8 z-50 bg-slate-900 text-white p-3 rounded-full shadow-lg hover:bg-slate-800 transition-all duration-300 hover:scale-110 flex items-center justify-center"
          aria-label="Scroll to top"
        >
          <ChevronUp className="w-6 h-6" />
        </button>
      )}
    </div>
  )
}

