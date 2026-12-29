import DeviceFrame from './DeviceFrame'
import { Faint, StickyNote, type FormulaName, type Note } from './MathDecor'

export interface DemoStep {
  title: string
  text: string
  demo: React.ReactNode
  note: Note
}

// Between one step and the next
const BETWEEN: FormulaName[] = ['growth', 'product', 'log', 'speed', 'sine', 'power']

/** The numbered steps on the pages for teachers and students, each with a demo to try beside it. */
export default function DemoSteps({ steps }: { steps: DemoStep[] }) {
  return (
    <div className="space-y-24 sm:space-y-32">
      {steps.map(({ title, text, demo, note }, index) => {
        // Every other step has its demo on the left
        const flipped = index % 2 === 1
        return (
          <div
            key={title}
            className={`relative grid grid-cols-1 items-center gap-12 lg:gap-16 ${
              flipped ? 'lg:grid-cols-[minmax(0,6fr)_minmax(0,4fr)]' : 'lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]'
            }`}
          >
            <div className={flipped ? 'lg:order-2' : ''}>
              <StickyNote note={note} label={`Step ${index + 1}`} className={`relative mb-7 transition-transform hover:rotate-0 ${flipped ? 'rotate-3' : '-rotate-3'}`} />
              <h3 className="mb-6 text-3xl font-semibold leading-tight text-[#1f1f1f] sm:text-4xl">{title}</h3>
              <p className="text-lg leading-relaxed text-[#737373]">{text}</p>
            </div>
            <div className={`relative flex w-full items-center justify-center ${flipped ? 'lg:order-1' : ''}`}>
              <DeviceFrame>{demo}</DeviceFrame>
            </div>
            {index < steps.length - 1 && <Faint formula={BETWEEN[index % BETWEEN.length]} className={`-bottom-24 ${flipped ? 'left-[52%] rotate-3' : 'left-[28%] -rotate-3'}`} />}
          </div>
        )
      })}
    </div>
  )
}
