import { Check } from 'lucide-react'
import { setupSteps } from '@/lib/school'

interface SetupStepsProps {
  steps: ReturnType<typeof setupSteps>
  /** The first step that isn't finished */
  current: number
  onOpen: (step: ReturnType<typeof setupSteps>[number]) => void
}

/** What a new school does first, in order. Each step opens the place where it's done. */
export default function SetupSteps({ steps, current, onOpen }: SetupStepsProps) {
  return (
    <section aria-label="Set up your school" className="bg-white border border-slate-200 rounded-xl p-2 sm:p-3">
      <ol className="sm:grid sm:grid-cols-4 sm:gap-2">
        {steps.map((step, index) => (
          <li key={step.title}>
            <button
              type="button"
              onClick={() => onOpen(step)}
              aria-current={index === current ? 'step' : undefined}
              className={`flex h-full w-full items-start gap-3 rounded-lg p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${index === current ? 'bg-slate-100' : 'hover:bg-slate-50'}`}
            >
              <span
                className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  step.done ? 'bg-green-700 text-white' : index === current ? 'bg-slate-900 text-white' : 'border border-slate-400 text-slate-700'
                }`}
              >
                {step.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-label="Done" /> : index + 1}
              </span>
              <span className="min-w-0">
                <span className="block font-medium leading-6 text-slate-900">{step.title}</span>
                <span className="block text-sm text-slate-600">{step.status}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
