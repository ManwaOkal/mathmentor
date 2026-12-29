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
  /** Who the page is for, such as "Teachers" */
  audience: string
  title: string
  intro: string
  /** The sticky notes on the right and the left of the title */
  notes: [Note, Note]
  steps: DemoStep[]
  /** Anything that goes under the introduction */
  children?: React.ReactNode
}

/** The public pages for teachers, students and schools: an introduction, then steps with a demo each. */
export default function DemoPage({ audience, title, intro, notes, steps, children }: DemoPageProps) {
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
        <div className="hidden xl:block">
          <StickyNote note={notes[0]} className="absolute right-14 top-32 rotate-6" />
          <StickyNote note={notes[1]} className="absolute left-12 top-44 -rotate-6" />
        </div>
      </Backdrop>

      <Navbar rightContent={<Auth />} />

      {/* Hero Section */}
      <section className="relative pt-16 sm:pt-20 pb-12 sm:pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center relative z-10">
          <div className="text-sm sm:text-base text-[#737373] mb-2 font-medium">For {audience}</div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold text-[#1f1f1f] mb-6 leading-tight tracking-tight">
            {title}
          </h1>
          <p className="text-xl sm:text-2xl text-[#737373] max-w-2xl mx-auto leading-relaxed">
            {intro}
          </p>
          {children}
        </div>
      </section>

      <section className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-8">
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

