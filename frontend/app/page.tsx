'use client'

import { useEffect, Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import Auth from '@/components/Auth'
import Navbar from '@/components/Navbar'
import DeviceFrame from '@/components/landing/DeviceFrame'
import { Backdrop, Faint } from '@/components/landing/MathDecor'
import StudentDemo from '@/components/landing/StudentScreens'
import { 
  CheckCircle,
  ArrowRight,
  Mail,
  Send,
  ArrowRightCircle,
} from 'lucide-react'
import { useAuth } from '../lib/auth/useAuth'
import { UserRole } from '../lib/auth/types'

function HomeContent() {
  const { user, profile, loading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [emailError, setEmailError] = useState('')

  // If we just logged out, clear any session data
  useEffect(() => {
    if (searchParams?.get('logged_out') === 'true' && typeof window !== 'undefined') {
      // Clear Supabase session from localStorage
      const keysToRemove: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && (key.startsWith('sb-') || key.includes('supabase'))) {
          keysToRemove.push(key)
        }
      }
      keysToRemove.forEach(key => localStorage.removeItem(key))
      // Remove the query parameter from URL
      router.replace('/', { scroll: false })
    }
  }, [searchParams, router])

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

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <div className="mt-3 text-slate-600">Loading...</div>
        </div>
      </div>
    )
  }

  // If user is logged in, show loading while redirecting (prevent flash of homepage)
  if (user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <div className="mt-3 text-slate-600">Redirecting...</div>
        </div>
      </div>
    )
  }

  // Show landing page only for non-logged-in users
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 relative overflow-hidden">
      <Backdrop>
        <Faint formula="power" className="left-[56%] top-32 -rotate-6" />
        <Faint sketch="tangent" className="right-[5%] top-28 rotate-6" />
        <Faint formula="area" className="left-[46%] top-[42rem] rotate-3 xl:left-[60%]" />
        <Faint sketch="waves" className="right-[6%] top-[41rem] -rotate-6" />
      </Backdrop>

      {/* Navigation Bar */}
      <Navbar rightContent={<Auth />} />

      {/* Hero Section - Editorial Style */}
      <section className="relative pt-8 sm:pt-12 pb-16 sm:pb-20 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-10 lg:gap-10 items-center">
            {/* Left: Content */}
            <div>
              <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-6xl xl:text-8xl font-bold mb-8 leading-[1.05] tracking-[-0.02em]">
                <span className="bg-gradient-to-r from-slate-800 via-slate-700 to-slate-900 bg-clip-text text-transparent">Train your own AI</span>{' '}
                <span className="bg-gradient-to-r from-slate-800 via-slate-700 to-slate-900 bg-clip-text text-transparent">teaching assistants</span>
              </h1>
              
              {/* Outcome-focused bullets - no boxes */}
              <div className="space-y-4 mb-8">
                <div className="flex items-start gap-4">
                  <CheckCircle className="w-5 h-5 text-slate-600 flex-shrink-0 mt-0.5" />
                  <p className="text-lg bg-gradient-to-r from-green-600 via-slate-700 to-slate-800 bg-clip-text text-transparent leading-relaxed font-medium">Students get instant, personalized help when they need it</p>
                </div>
                <div className="flex items-start gap-4">
                  <CheckCircle className="w-5 h-5 text-slate-600 flex-shrink-0 mt-0.5" />
                  <p className="text-lg bg-gradient-to-r from-green-600 via-slate-700 to-slate-800 bg-clip-text text-transparent leading-relaxed font-medium">Teachers customize AI to match their teaching style</p>
                </div>
                <div className="flex items-start gap-4">
                  <CheckCircle className="w-5 h-5 text-slate-600 flex-shrink-0 mt-0.5" />
                  <p className="text-lg bg-gradient-to-r from-green-600 via-slate-700 to-slate-800 bg-clip-text text-transparent leading-relaxed font-medium">See student progress and learning gaps in real-time</p>
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('openAuth'))
                  }}
                  className="px-8 lg:px-6 xl:px-8 py-4 whitespace-nowrap bg-[#1f1f1f] text-white rounded-lg hover:bg-[#2d2d2d] transition-all font-semibold shadow-sm hover:shadow-md flex items-center justify-center gap-2 text-base"
                >
                  Sign In
                  <ArrowRight className="w-5 h-5" />
                </button>
                <button
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('openAuth', { detail: { mode: 'signup' } }))
                  }}
                  className="px-8 lg:px-4 xl:px-8 py-4 whitespace-nowrap bg-transparent text-[#1f1f1f] hover:bg-[#f5f5f5] transition-all font-semibold text-center text-base flex items-center justify-center rounded-lg"
                >
                  Create Student Account
                </button>
              </div>
            </div>

            {/* Right: lesson chat showing the teacher's plan */}
            <DeviceFrame maxWidth={720}>
              <StudentDemo start="lesson" lesson="coaster" />
            </DeviceFrame>
          </div>
        </div>
      </section>

      {/* Partners Section - Enhanced */}
      <section className="relative py-20 sm:py-28 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 overflow-hidden">
        <Backdrop>
          <Faint formula="limit" className="left-[5%] top-28 -rotate-6" />
          <Faint sketch="peak" className="right-[8%] top-24 rotate-6" />
        </Backdrop>
        
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="text-center mb-12 sm:mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-sm rounded-full border border-slate-200/50 shadow-sm mb-6">
              <span className="text-sm font-medium text-slate-700">Trusted Partners</span>
            </div>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold text-[#1f1f1f] mb-6 leading-tight">
              Trusted by 10 Schools
            </h2>
            <p className="text-lg sm:text-xl text-[#737373] max-w-2xl mx-auto leading-relaxed">
              Join our growing community of partner high schools.
            </p>
          </div>
          
          <div className="relative overflow-hidden py-10">
            {/* Enhanced gradient fade edges */}
            <div className="absolute left-0 top-0 bottom-0 w-32 sm:w-48 bg-gradient-to-r from-slate-50 via-slate-50/90 to-transparent z-20 pointer-events-none"></div>
            <div className="absolute right-0 top-0 bottom-0 w-32 sm:w-48 bg-gradient-to-l from-slate-50 via-slate-50/90 to-transparent z-20 pointer-events-none"></div>
            
            {/* Marquee container with pause on hover */}
            <div className="flex animate-marquee hover:[animation-play-state:paused] group" style={{ width: 'fit-content' }}>
              {[
                { src: '/logos/chavakali.jpeg', alt: 'Chavakali High School' },
                { src: '/logos/chuluni.jpeg', alt: 'Chuluni' },
                { src: '/logos/kaboyce.png', alt: 'Kaboyce' },
                { src: '/logos/kagwa.png', alt: 'Kagwa' },
                { src: '/logos/kisii.png', alt: 'Kisii High School' },
                { src: '/logos/kivukoni.png', alt: 'Kivukoni' },
                { src: '/logos/kyondoni.jpeg', alt: 'Kyondoni' },
                { src: '/logos/nduru.jpeg', alt: 'Nduru' },
                { src: '/logos/nkoma.png', alt: 'Nkoma' },
                { src: '/logos/shikoti.png', alt: 'Shikoti' },
              ].map((logo, idx) => (
                <div
                  key={`logo-${idx}`}
                  className="group/logo flex items-center justify-center mx-4 sm:mx-6 flex-shrink-0"
                >
                  <div className="relative bg-white/95 backdrop-blur-sm rounded-2xl p-6 sm:p-8 shadow-lg hover:shadow-2xl transition-all duration-500 border border-slate-200/60 hover:border-slate-300/80 hover:scale-110 w-56 sm:w-64 md:w-56 h-40 sm:h-44 md:h-40 flex items-center justify-center overflow-hidden">
                    {/* Animated gradient overlay */}
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-slate-50/80 via-white/50 to-slate-50/80 opacity-0 group-hover/logo:opacity-100 transition-opacity duration-500"></div>
                    {/* Shine effect */}
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover/logo:translate-x-full transition-transform duration-1000"></div>
                  <Image
                    src={logo.src}
                    alt={logo.alt}
                    width={200}
                    height={120}
                    className="relative z-10 max-w-full max-h-full object-contain transition-all duration-500 group-hover/logo:scale-105 filter grayscale-[0.3] group-hover/logo:grayscale-0"
                    quality={75}
                    loading="lazy"
                    sizes="(max-width: 640px) 140px, (max-width: 1024px) 160px, 200px"
                  />
                  </div>
                </div>
              ))}
              
              {/* Duplicate set for seamless loop */}
              {[
                { src: '/logos/chavakali.jpeg', alt: 'Chavakali High School' },
                { src: '/logos/chuluni.jpeg', alt: 'Chuluni' },
                { src: '/logos/kaboyce.png', alt: 'Kaboyce' },
                { src: '/logos/kagwa.png', alt: 'Kagwa' },
                { src: '/logos/kisii.png', alt: 'Kisii High School' },
                { src: '/logos/kivukoni.png', alt: 'Kivukoni' },
                { src: '/logos/kyondoni.jpeg', alt: 'Kyondoni' },
                { src: '/logos/nduru.jpeg', alt: 'Nduru' },
                { src: '/logos/nkoma.png', alt: 'Nkoma' },
                { src: '/logos/shikoti.png', alt: 'Shikoti' },
              ].map((logo, idx) => (
                <div
                  key={`logo-duplicate-${idx}`}
                  className="group/logo flex items-center justify-center mx-4 sm:mx-6 flex-shrink-0"
                >
                  <div className="relative bg-white/95 backdrop-blur-sm rounded-2xl p-6 sm:p-8 shadow-lg hover:shadow-2xl transition-all duration-500 border border-slate-200/60 hover:border-slate-300/80 hover:scale-110 w-56 sm:w-64 md:w-56 h-40 sm:h-44 md:h-40 flex items-center justify-center overflow-hidden">
                    {/* Animated gradient overlay */}
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-slate-50/80 via-white/50 to-slate-50/80 opacity-0 group-hover/logo:opacity-100 transition-opacity duration-500"></div>
                    {/* Shine effect */}
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover/logo:translate-x-full transition-transform duration-1000"></div>
                  <Image
                    src={logo.src}
                    alt={logo.alt}
                    width={200}
                    height={120}
                    className="relative z-10 max-w-full max-h-full object-contain transition-all duration-500 group-hover/logo:scale-105 filter grayscale-[0.3] group-hover/logo:grayscale-0"
                    quality={75}
                    loading="lazy"
                    sizes="(max-width: 640px) 140px, (max-width: 1024px) 160px, 200px"
                  />
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </section>

      {/* Call to Action Section */}
      <section className="relative py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 overflow-hidden">
        <Backdrop>
          <Faint sketch="vase" className="left-[8%] top-28 -rotate-6" />
          <Faint formula="volume" className="right-[7%] top-32 rotate-6" />
        </Backdrop>

        <div className="max-w-5xl mx-auto relative z-10">
          <div className="text-center mb-12 sm:mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-sm rounded-full border border-slate-200/50 shadow-sm mb-6">
              <Mail className="w-4 h-4 text-slate-600" />
              <span className="text-sm font-medium text-slate-700">Let's Connect</span>
            </div>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold text-[#1f1f1f] mb-6 leading-tight">
              Get in Touch
            </h2>
            <p className="text-lg sm:text-xl text-[#737373] max-w-2xl mx-auto leading-relaxed">
              Have questions or want to learn more? Reach out to us directly or subscribe to stay updated with the latest news and features.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-10">
            {/* Get in Touch Card */}
            <div className="group relative flex flex-col items-center justify-center p-10 bg-white/90 backdrop-blur-sm rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-500 border border-slate-200/60 hover:border-slate-300/80 overflow-hidden">
              
              <div className="relative z-10 w-full">
                <div className="w-16 h-16 mx-auto mb-6 bg-slate-100 rounded-2xl flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300">
                  <Mail className="w-8 h-8 text-slate-700" />
                </div>
                <h3 className="text-2xl font-bold text-[#1f1f1f] mb-3 text-center">Contact Us</h3>
                <p className="text-base text-[#737373] mb-8 text-center leading-relaxed">
                  Send us an email directly and we'll get back to you as soon as possible
                </p>
                <a
                  href="mailto:careyokal@gmail.com"
                  className="group/btn inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-[#1f1f1f] to-[#2d2d2d] text-white rounded-xl hover:from-[#2d2d2d] hover:to-[#1f1f1f] transition-all font-semibold shadow-lg hover:shadow-xl w-full justify-center"
                >
                  <Mail className="w-5 h-5 group-hover/btn:scale-110 transition-transform" />
                  <span>Get in Touch</span>
                  <ArrowRight className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" />
                </a>
              </div>
            </div>

            {/* Newsletter Signup Form */}
            <div className="group relative flex flex-col p-10 bg-white/90 backdrop-blur-sm rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-500 border border-slate-200/60 hover:border-slate-300/80 overflow-hidden">
              
              <div className="relative z-10 w-full">
                <div className="w-16 h-16 mx-auto mb-6 bg-slate-100 rounded-2xl flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300">
                  <Send className="w-8 h-8 text-slate-700" />
                </div>
                <h3 className="text-2xl font-bold text-[#1f1f1f] mb-3 text-center">Stay Updated</h3>
                <p className="text-base text-[#737373] mb-8 text-center leading-relaxed">
                  Subscribe to get the latest news, updates, and feature announcements
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    
                    // Prevent double submission
                    if (isSubmitting) return
                    
                    // Clear previous errors
                    setEmailError('')
                    setSubmitStatus('idle')

                    // Basic client-side email validation
                    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
                    if (!email || !emailRegex.test(email)) {
                      setEmailError('Please enter a valid email address')
                      return
                    }

                    setIsSubmitting(true)

                    try {
                      const { api } = await import('../lib/api')
                      const result = await api.subscribeNewsletter(email.trim(), name?.trim() || undefined, 'landing_page')
                      
                      if (result.success) {
                        setSubmitStatus('success')
                        setEmail('')
                        setName('')
                        
                        // Reset success message after 5 seconds
                        setTimeout(() => {
                          setSubmitStatus('idle')
                        }, 5000)
                      } else {
                        throw new Error(result.message || 'Subscription failed')
                      }
                    } catch (error) {
                      // Error occurred
                      setSubmitStatus('error')
                      setEmailError(error instanceof Error ? error.message : 'Failed to subscribe. Please try again.')
                      
                      // Reset error message after 5 seconds
                      setTimeout(() => {
                        setSubmitStatus('idle')
                        setEmailError('')
                      }, 5000)
                    } finally {
                      setIsSubmitting(false)
                    }
                  }}
                  className="space-y-5"
                >
                  {name && (
                    <div className="animate-in slide-in-from-top-2 duration-300">
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name (optional)"
                        className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1f1f1f] focus:border-[#1f1f1f] text-sm text-slate-900 placeholder:text-slate-400 transition-all bg-white/50 backdrop-blur-sm"
                        disabled={isSubmitting}
                      />
                    </div>
                  )}
                  <div>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (emailError) setEmailError('')
                      }}
                      onBlur={() => {
                        if (email && !name) {
                          // Extract name from email if not provided
                          const emailName = email.split('@')[0].replace(/[^a-zA-Z]/g, ' ')
                          if (emailName) setName(emailName)
                        }
                      }}
                      placeholder="Enter your email"
                      required
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 text-sm text-slate-900 placeholder:text-slate-400 transition-all bg-white/50 backdrop-blur-sm ${
                        emailError 
                          ? 'border-red-300 focus:ring-red-500 focus:border-red-500' 
                          : 'border-slate-300 focus:ring-[#1f1f1f] focus:border-[#1f1f1f]'
                      }`}
                      disabled={isSubmitting}
                    />
                    {emailError && (
                      <p className="text-xs text-red-600 mt-2 ml-1">{emailError}</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting || !email}
                    className="group/btn w-full px-8 py-4 bg-gradient-to-r from-[#1f1f1f] to-[#2d2d2d] text-white rounded-xl hover:from-[#2d2d2d] hover:to-[#1f1f1f] transition-all font-semibold shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Subscribing...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-5 h-5 group-hover/btn:scale-110 transition-transform" />
                        <span>Subscribe Now</span>
                        <ArrowRight className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" />
                      </>
                    )}
                  </button>
                  {submitStatus === 'success' && (
                    <div className="animate-in slide-in-from-top-2 duration-300 text-sm text-green-700 text-center bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4 shadow-sm">
                      <div className="flex items-center justify-center gap-2">
                        <CheckCircle className="w-5 h-5 text-green-600" />
                        <span className="font-medium">Successfully subscribed! Check your email for confirmation.</span>
                      </div>
                    </div>
                  )}
                  {submitStatus === 'error' && (
                    <div className="animate-in slide-in-from-top-2 duration-300 text-sm text-red-700 text-center bg-gradient-to-r from-red-50 to-pink-50 border border-red-200 rounded-xl p-4 shadow-sm">
                      <span className="font-medium">Something went wrong. Please try again later.</span>
                    </div>
                  )}
                </form>
                <p className="text-xs text-[#737373] mt-6 text-center">
                  We respect your privacy. Unsubscribe at any time.
                </p>
              </div>
            </div>
          </div>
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

    </div>
  )
}

export default function Home() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <div className="mt-3 text-slate-600">Loading...</div>
        </div>
      </div>
    }>
      <HomeContent />
    </Suspense>
  )
}


