'use client'

import Image from 'next/image'
import { Home } from 'lucide-react'

interface HomeButtonProps {
  onClick: () => void
  label?: string
}

/** The way back to the main page from inside the app: the logo on small screens, and a labelled button on wider ones. */
export default function HomeButton({ onClick, label = 'Home' }: HomeButtonProps) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="flex-shrink-0 rounded-lg text-slate-600 hover:text-slate-900 transition-all duration-200 group md:inline-flex md:items-center md:gap-2 md:px-3 md:py-1.5 md:hover:bg-slate-100"
    >
      <Image src="/mathmentor_logo.png" alt="" width={300} height={100} className="h-14 w-auto mix-blend-multiply md:hidden" priority />
      <Home className="hidden md:block w-4 h-4 transition-transform group-hover:scale-110" />
      <span className="hidden md:inline text-sm font-medium">{label}</span>
    </button>
  )
}
