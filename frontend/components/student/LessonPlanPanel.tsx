import { Check, ChevronDown, FileText } from 'lucide-react'
import type { LessonPlan } from '@/lib/lesson'
import Exponents from './Exponents'

const heading = (plan: LessonPlan) => (plan.author === 'teacher' ? 'Your teacher’s lesson plan' : 'Lesson plan')

function Steps({ plan, step }: { plan: LessonPlan; step: number }) {
  return (
    <ol className="space-y-1">
      {plan.steps.map((label, index) => {
        const done = index < step
        const active = index === step
        return (
          <li
            key={index}
            aria-current={active ? 'step' : undefined}
            className={`flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm leading-5 transition-colors duration-500 ${
              active ? 'bg-blue-100/70 text-slate-900' : 'text-slate-600'
            }`}
          >
            <span
              className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors duration-500 ${
                done ? 'bg-green-600 text-white' : active ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {done ? <Check className="h-3 w-3" strokeWidth={3} aria-label="Done" /> : index + 1}
            </span>
            <span className="min-w-0 break-words"><Exponents text={label} /></span>
          </li>
        )
      })}
    </ol>
  )
}

/** The plan as a side panel, for wide screens. */
export function LessonPlanPanel({ plan, step }: { plan: LessonPlan; step: number }) {
  return (
    <section className="demo-rise overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label={heading(plan)}>
      <div className="flex items-center gap-2 bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-white">
        <FileText className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
        {heading(plan)}
      </div>
      <div className="p-2">
        <Steps plan={plan} step={step} />
        {plan.author === 'mathmentor' && (
          <p className="px-2 pb-1 pt-2 text-xs text-slate-500">Drafted from your teacher’s activity</p>
        )}
      </div>
    </section>
  )
}

/** The plan as one line that opens, for phones and tablets. */
export function LessonPlanBar({ plan, step }: { plan: LessonPlan; step: number }) {
  const finished = step >= plan.steps.length
  return (
    <details className="group border-b border-slate-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-2.5 text-sm [&::-webkit-details-marker]:hidden">
        <FileText className="h-4 w-4 flex-shrink-0 text-slate-500" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-slate-700">
          <strong className="font-semibold text-slate-900">
            {finished ? 'Plan complete' : `Step ${step + 1} of ${plan.steps.length}`}
          </strong>
          {!finished && <> · <Exponents text={plan.steps[step]} /></>}
        </span>
        <ChevronDown className="h-4 w-4 flex-shrink-0 text-slate-500 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-2 pb-3">
        <p className="px-2 pb-1.5 text-xs font-medium text-slate-500">{heading(plan)}</p>
        <Steps plan={plan} step={step} />
      </div>
    </details>
  )
}
