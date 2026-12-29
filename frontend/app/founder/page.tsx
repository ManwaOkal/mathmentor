'use client'

import Image from 'next/image'
import Navbar from '@/components/Navbar'
import Auth from '@/components/Auth'
import { Backdrop, Faint } from '@/components/landing/MathDecor'

export default function FounderPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-slate-100 relative overflow-hidden">
      <Backdrop>
        <Faint formula="power" className="left-[7%] top-48 -rotate-6" />
        <Faint sketch="tangent" className="right-[8%] top-44 rotate-6" />
        <Faint sketch="area" className="left-[9%] top-[34rem] rotate-3" />
        <Faint formula="area" className="right-[7%] top-[35rem] -rotate-3" />
      </Backdrop>

      <Navbar rightContent={<Auth />} />

      {/* Hero Section */}
      <section className="relative pt-16 sm:pt-20 pb-12 sm:pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-slate-900 mb-4 sm:mb-6">
            About the Founder
          </h1>
        </div>
      </section>

      {/* Main Content */}
      <section className="relative py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto relative z-10">
          {/* Founder */}
          <div className="mb-12 sm:mb-16">
            <div className="text-center">
              <div className="w-48 h-48 sm:w-56 sm:h-56 mx-auto mb-6 sm:mb-8 relative">
                <Image
                  src="/carey.jpeg"
                  alt="Carey Okal"
                  width={224}
                  height={224}
                  className="rounded-full object-cover w-full h-full shadow-2xl"
                  quality={90}
                  priority
                  sizes="(max-width: 640px) 192px, 224px"
                />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4 sm:mb-6">Carey Okal</h2>
              <p className="text-base sm:text-lg text-slate-700 max-w-2xl mx-auto leading-relaxed">
                Carey is a recent Information Science graduate of Cornell University (Master&rsquo;s December 2026, B.S. May 2026), with a concentration in Data Science and Interactive Technology. Passionate about leveraging technology to transform education, Carey founded MathMentor to make personalized math tutoring accessible to students everywhere.
              </p>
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

