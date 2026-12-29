'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Auth from '@/components/Auth'
import HomeButton from '@/components/HomeButton'
import Toast from '@/components/Toast'
import ClassList from './ClassList'
import { darkButton } from './InviteList'
import { Problem } from './SchoolCard'
import SetupSteps from './SetupSteps'
import TeacherList from './TeacherList'
import { AdminSchool, SchoolTab, setupSteps, useChange } from '@/lib/school'

const TABS: SchoolTab[] = ['Classes', 'Teachers']

interface SchoolDashboardProps {
  mine: AdminSchool
  reload: () => Promise<void>
  reloadError: string
}

/** Where a school's administrators list its classes, invite its teachers and choose who teaches what. */
export default function SchoolDashboard({ mine, reload, reloadError }: SchoolDashboardProps) {
  const router = useRouter()
  const tabs = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<SchoolTab>('Classes')
  const { change, busy, error, toast, say, closeToast } = useChange(reload)

  const steps = setupSteps(mine)
  // Once students are in, the school is running and the steps have done their job
  const settingUp = !steps[steps.length - 1].done
  const current = steps.findIndex((step) => !step.done)
  const next = settingUp && steps[current].tab !== tab ? steps[current] : null
  const counts = { Classes: mine.grades.reduce((sum, grade) => sum + grade.classes.length, 0), Teachers: mine.people.length }

  const open = (step: { tab: SchoolTab }) => {
    setTab(step.tab)
    tabs.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        compact
        leftContent={<HomeButton label="My Classes" onClick={() => router.push('/teacher')} />}
        rightContent={<Auth />}
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <h1 className="mb-6 text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight [overflow-wrap:anywhere]">{mine.school.name}</h1>
        {settingUp && <SetupSteps steps={steps} current={current} onOpen={open} />}

        <div ref={tabs} className="mt-6 mb-6 flex gap-6 border-b border-slate-200 scroll-mt-24">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setTab(name)}
              aria-current={name === tab ? 'page' : undefined}
              className={`-mb-px border-b-2 px-1 py-3 font-medium transition-colors ${name === tab ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'}`}
            >
              {name} <span className="ml-0.5 text-sm font-normal text-slate-600">{counts[name]}</span>
            </button>
          ))}
        </div>

        {(error || reloadError) && <div className="mb-6"><Problem>{error || reloadError}</Problem></div>}

        {tab === 'Classes' ? <ClassList mine={mine} busy={busy} change={change} say={say} /> : <TeacherList mine={mine} busy={busy} change={change} say={say} />}

        {next && (
          <button type="button" onClick={() => open(next)} className={`${darkButton} mt-6 inline-flex w-full items-center justify-center gap-2 sm:w-auto`}>
            Next: {next.title}
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </main>

      {toast && <Toast key={toast} message={toast} duration={5000} onClose={closeToast} />}
    </div>
  )
}
