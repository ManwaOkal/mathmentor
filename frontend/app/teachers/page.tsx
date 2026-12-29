'use client'

import { useEffect, useState } from 'react'
import Navbar from '@/components/Navbar'
import Auth from '@/components/Auth'
import DemoSteps, { type DemoStep } from '@/components/landing/DemoSteps'
import { Backdrop, StickyNote } from '@/components/landing/MathDecor'
import TeacherDemo from '@/components/landing/TeacherScreens'
import { useAuth } from '@/lib/auth/useAuth'
import { useRouter } from 'next/navigation'
import { UserRole } from '@/lib/auth/types'
import { ChevronUp } from 'lucide-react'

const STEPS: DemoStep[] = [
  {
    title: 'Create a Classroom',
    text: 'Set up your classroom and get a unique join code to share with students. Manage multiple classes effortlessly.',
    demo: <TeacherDemo start="classrooms" />,
    note: { paper: 'yellow', sketch: 'points', formula: 'limit' },
  },
  {
    title: 'Create Activities',
    text: 'Choose whether to use your own curriculum materials or general AI knowledge sources. Create engaging learning activities tailored to your teaching style.',
    demo: <TeacherDemo start="create" />,
    note: { paper: 'blue', sketch: 'strips', formula: 'area' },
  },
  {
    title: 'What Your Students See',
    text: 'Your lesson plan becomes a conversation that moves at each student’s pace. This is a sample lesson: answer the question, or press Explore and spin a curve of your own.',
    demo: <TeacherDemo start="lesson" />,
    note: { paper: 'green', sketch: 'vase', formula: 'volume' },
  },
  {
    title: 'Manage Created Activities',
    text: 'View, edit, and organize all your learning activities in one place. Sync activities to students, update content, and manage your classroom curriculum efficiently.',
    demo: <TeacherDemo start="activities" />,
    note: { paper: 'purple', sketch: 'waves', formula: 'sine' },
  },
  {
    title: 'Fine-Tune Your AI Tutor',
    text: 'Customize how the AI responds by providing teaching examples. The AI learns from your style and adapts automatically.',
    demo: <TeacherDemo start="fine-tuning" />,
    note: { paper: 'pink', sketch: 'tangent', formula: 'chain' },
  },
  {
    title: 'Track Individual Progress',
    text: 'See how each student performs across all activities. Identify strengths, weaknesses, and learning patterns to provide targeted support.',
    demo: <TeacherDemo start="progress" />,
    note: { paper: 'orange', sketch: 'climb', formula: 'climbing' },
  },
  {
    title: 'Analytics & Insights',
    text: 'Monitor student engagement, view detailed analytics, and identify learning gaps with comprehensive reports.',
    demo: <TeacherDemo start="analytics" />,
    note: { paper: 'blue', sketch: 'peak', formula: 'bending' },
  },
]

export default function TeachersPage() {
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
          <StickyNote note={{ paper: 'yellow', sketch: 'area', formula: 'area' }} className="absolute right-14 top-32 rotate-6" />
          <StickyNote note={{ paper: 'blue', sketch: 'tangent', formula: 'power' }} className="absolute left-12 top-44 -rotate-6" />
        </div>
      </Backdrop>

      <Navbar rightContent={<Auth />} />

      {/* Hero Section */}
      <section className="relative pt-16 sm:pt-20 pb-12 sm:pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center relative z-10">
          <div className="text-sm sm:text-base text-[#737373] mb-2 font-medium">For Teachers</div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold text-[#1f1f1f] mb-6 leading-tight tracking-tight">
            Powerful tools for educators
          </h1>
          <p className="text-xl sm:text-2xl text-[#737373] max-w-2xl mx-auto leading-relaxed">
            Create, manage, and track student progress with ease
          </p>
        </div>
      </section>

      {/* Teacher Features Section */}
      <section className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto relative z-10">
          <DemoSteps steps={STEPS} />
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

