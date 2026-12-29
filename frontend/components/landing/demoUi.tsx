'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Home, Share2, User } from 'lucide-react'

/** Text typeset like KaTeX, using the KaTeX fonts the app already loads. */
export function Maths({ children }: { children: React.ReactNode }) {
  return (
    <span className="whitespace-nowrap text-[1.12em] leading-none" style={{ fontFamily: 'KaTeX_Main, Georgia, serif' }}>
      {children}
    </span>
  )
}

/** An italic variable inside <Maths>. */
export function V({ children }: { children: React.ReactNode }) {
  return <span style={{ fontFamily: 'KaTeX_Math, Georgia, serif', fontStyle: 'italic' }}>{children}</span>
}

export function Sup({ children }: { children: React.ReactNode }) {
  return <sup className="top-[-0.45em] text-[0.7em]">{children}</sup>
}

export function Frac({ top, bottom }: { top: React.ReactNode; bottom: React.ReactNode }) {
  return (
    <span className="mx-[0.15em] inline-flex flex-col items-center align-middle text-[0.88em] leading-[1.15]">
      <span className="border-b border-current px-[0.15em]">{top}</span>
      <span className="px-[0.15em]">{bottom}</span>
    </span>
  )
}

/** An integral sign with its limits. */
export function Integral({ from, to }: { from: string; to: string }) {
  return (
    <span className="inline-flex items-center align-middle">
      <span className="text-[1.05em] leading-[2.1]" style={{ fontFamily: 'KaTeX_Size2, Georgia, serif' }}>∫</span>
      <span className="flex flex-col justify-between self-stretch py-[0.1em] text-[0.65em] leading-none">
        {/* The sign leans right, so its top limit sits further out */}
        <span className="pl-[0.75em]">{to}</span>
        <span>{from}</span>
      </span>
    </span>
  )
}

export function Caret() {
  return <span aria-hidden="true" className="demo-caret ml-px inline-block h-[1.1em] w-[1.5px] translate-y-[0.2em] bg-blue-600" />
}

/** Added to everything a visitor can press. */
export const pressable =
  'cursor-pointer transition active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1'

export const card = 'rounded-md border border-slate-200 bg-white shadow-sm sm:rounded-lg'
export const darkButton = `${pressable} flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-900 px-3 py-2 text-[12px] font-medium text-white hover:bg-slate-700 sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-[11px]`
export const lightButton = `${pressable} flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-2 text-[12px] font-medium text-slate-700 hover:border-slate-500 sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-[11px]`

export function Spinner() {
  return <span aria-hidden="true" className="h-3 w-3 flex-shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
}

/**
 * For text fields in a demo. They are set at 16px and drawn smaller, because
 * iPhones zoom the whole page in on fields with smaller text.
 */
export const smallField =
  'absolute left-0 top-0 h-[125%] w-[125%] origin-top-left scale-[0.8] bg-transparent text-base font-normal text-slate-900 placeholder:text-slate-500 focus:outline-none sm:h-[150%] sm:w-[150%] sm:scale-[0.6667]'
export const fieldBox =
  'relative overflow-hidden rounded border border-slate-300 bg-white focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 sm:rounded-md'

/** The screen a demo is on. Pressing a button moves to another one, as it would in the app. */
export function useScreens<Name extends string>(start: Name) {
  const ref = useRef<HTMLDivElement>(null)
  const [screen, setScreen] = useState(start)
  const [moved, setMoved] = useState(false)

  const go = (next: Name) => {
    setScreen(next)
    setMoved(true)
    // The button that was pressed is about to go, so keep keyboard focus inside the demo
    ref.current?.focus({ preventScroll: true })
  }
  return { ref, screen, moved, go }
}

/** The app's top bar. */
export function AppBar({ title, user, badge, onHome }: { title?: string; user?: string; badge?: string; onHome: () => void }) {
  return (
    <div className="flex h-10 flex-shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-3.5 text-[12px] text-slate-700 sm:h-9 sm:px-3.5 sm:text-xs">
      <span className="flex sm:min-w-[84px]">
        <button type="button" onClick={onHome} className={`${pressable} -m-1.5 flex items-center gap-1.5 rounded p-1.5 hover:bg-slate-100 hover:text-slate-900`}>
          <Home className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Home</span>
        </button>
      </span>
      <span className="min-w-0 flex-1 truncate text-center font-semibold text-slate-900">{title}</span>
      <span className="flex items-center justify-end gap-1.5 whitespace-nowrap sm:min-w-[84px]">
        {badge && <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium sm:inline sm:text-[10px]">{badge}</span>}
        {user && (
          <>
            <User className="h-4 w-4 text-slate-600 sm:h-3 sm:w-3" aria-hidden="true" />
            {/* A phone has room for the title or the name */}
            <span className={title ? 'hidden sm:inline' : undefined}>{user}</span>
          </>
        )}
      </span>
    </div>
  )
}

export const TEACHER = 'Ms. Achieng'
export const JOIN_CODE = '7C4E9A'

export type TeacherTab = 'Activities' | 'Fine-Tuning' | 'Analytics'
const TEACHER_TABS: TeacherTab[] = ['Activities', 'Fine-Tuning', 'Analytics']

/** The tabs under the app's top bar. */
export function DemoTabs<Tab extends string>({ tabs, active, onSelect, children }: { tabs: Tab[]; active: Tab; onSelect: (tab: Tab) => void; children?: React.ReactNode }) {
  return (
    <div className="flex h-9 flex-shrink-0 items-center gap-1 border-b border-slate-200 bg-white px-1 text-[12px] text-slate-600 sm:h-8 sm:gap-2 sm:px-2 sm:text-[11px]">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          onClick={() => onSelect(tab)}
          aria-current={tab === active ? 'page' : undefined}
          className={`${pressable} flex h-full flex-1 items-center justify-center border-b-2 px-1.5 sm:flex-none ${
            tab === active ? 'border-slate-900 font-medium text-slate-900' : 'border-transparent hover:text-slate-900'
          }`}
        >
          {tab}
        </button>
      ))}
      {children}
    </div>
  )
}

/** The classroom tabs a teacher sees. */
export function TeacherTabs({ active, code, onSelect }: { active: TeacherTab; code: string; onSelect: (tab: TeacherTab) => void }) {
  const [copied, setCopied] = useState(false)

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // The browser said no, so the code is still there to read
    }
  }

  return (
    <DemoTabs tabs={TEACHER_TABS} active={active} onSelect={onSelect}>
      <button
        type="button"
        onClick={copyCode}
        aria-label={`Copy join code ${code}`}
        className={`${pressable} ml-auto hidden items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] hover:border-slate-400 sm:flex sm:text-[10px]`}
      >
        <span className="hidden sm:inline">Join Code:</span>
        <strong className="font-semibold">{copied ? 'Copied' : code}</strong>
        {copied ? <Check className="h-2.5 w-2.5 text-green-700" aria-hidden="true" /> : <Share2 className="h-2.5 w-2.5" aria-hidden="true" />}
      </button>
    </DemoTabs>
  )
}

// The widths these screens are drawn for, on the phone and on the laptop
const PHONE_WIDTH = 280
const FULL_WIDTH = 560

/**
 * Wraps a whole demo screen. On a smaller device the screen shrinks as one
 * piece, so nothing is cut off.
 */
export function Screen({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const box = ref.current
    if (!box || !('ResizeObserver' in window)) return
    const observer = new ResizeObserver(() => {
      const drawnFor = window.matchMedia('(min-width: 640px)').matches ? FULL_WIDTH : PHONE_WIDTH
      setScale(Math.min(1, box.clientWidth / drawnFor))
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className="h-full overflow-hidden">
      <div
        role="group"
        aria-label={label}
        className="flex origin-top-left select-none flex-col bg-slate-50 text-left leading-snug text-slate-700"
        style={{ width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  )
}
