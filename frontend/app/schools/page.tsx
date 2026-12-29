import Link from 'next/link'
import DemoPage from '@/components/landing/DemoPage'
import type { DemoStep } from '@/components/landing/DemoSteps'
import SchoolDemo from '@/components/landing/SchoolScreens'

const STEPS: DemoStep[] = [
  {
    title: 'Add Your Classes',
    text: 'Tap the grades you have and how many classes are in each one. The classes get their names by themselves.',
    demo: <SchoolDemo start="classes" />,
    note: { paper: 'yellow', sketch: 'climb', formula: 'climbing' },
  },
  {
    title: 'Invite Your Teachers',
    text: 'Type a teacher’s name and send them their link on WhatsApp or by email. Each link works once, so only the people you invite can join.',
    demo: <SchoolDemo start="invites" />,
    note: { paper: 'blue', sketch: 'tangent', formula: 'limit' },
  },
  {
    title: 'Assign Your Teachers',
    text: 'Pick a math teacher for each class, even if they haven’t joined yet. Every class gets its own code for students to join with.',
    demo: <SchoolDemo start="assign" />,
    note: { paper: 'green', sketch: 'strips', formula: 'area' },
  },
  {
    title: 'What Your Teachers See',
    text: 'They open the link, create an account and confirm their email. One more press and their classes are ready for them.',
    demo: <SchoolDemo start="join" />,
    note: { paper: 'pink', sketch: 'waves', formula: 'sine' },
  },
  {
    title: 'Run the School Together',
    text: 'See every teacher with their classes and students. Make a colleague an administrator to share the work, or remove someone who has left. Their classes are kept.',
    demo: <SchoolDemo start="teachers" />,
    note: { paper: 'purple', sketch: 'peak', formula: 'flat' },
  },
]

export default function SchoolsPage() {
  return (
    <DemoPage
      audience="Schools"
      title="Your whole school, in one place"
      intro="List your classes, bring in your teachers and choose who teaches what"
      notes={[
        { paper: 'yellow', sketch: 'waves', formula: 'product' },
        { paper: 'blue', sketch: 'area', formula: 'volume' },
      ]}
      steps={STEPS}
    >
      <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-8">
        <a
          href="mailto:careyokal@gmail.com?subject=MathMentor%20for%20our%20school"
          className="rounded-lg bg-[#1f1f1f] px-7 py-4 text-base font-semibold text-white shadow-lg transition-colors hover:bg-slate-700"
        >
          Set Up Your School
        </a>
        <Link href="/school" className="py-2 font-semibold text-slate-900 underline-offset-4 hover:underline">
          Already set up? Sign in
        </Link>
      </div>
    </DemoPage>
  )
}
