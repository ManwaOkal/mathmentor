import DeviceFrame from './DeviceFrame'
import { Faint, StickyNote, type FormulaName, type Note } from './MathDecor'

export interface DemoStep {
  title: string
  text: string
  demo: React.ReactNode
  /** The sticky note behind the demo */
  note: Note
}

// Between one step and the next
const BETWEEN: FormulaName[] = ['growth', 'product', 'log', 'speed', 'sine', 'power']

/** The steps on the pages for teachers, students and schools, each with a demo to try beside it. */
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
              <h3 className="mb-6 text-3xl font-semibold leading-tight text-[#1f1f1f] sm:text-4xl">{title}</h3>
              <p className="text-lg leading-relaxed text-slate-700">{text}</p>
            </div>
            <div className={`relative flex w-full items-center justify-center ${flipped ? 'lg:order-1' : ''}`}>
              <StickyNote note={note} className={`-right-2 -top-5 rotate-6 lg:-top-14 ${flipped ? 'lg:-right-10' : 'lg:-left-10 lg:right-auto lg:-rotate-6'}`} />
              <div className="relative w-full">
                <DeviceFrame>{demo}</DeviceFrame>
              </div>
            </div>
            {index < steps.length - 1 && <Faint formula={BETWEEN[index % BETWEEN.length]} className={`-bottom-24 ${flipped ? 'left-[72%] rotate-3' : 'left-[14%] -rotate-3'}`} />}
          </div>
        )
      })}
    </div>
  )
}
