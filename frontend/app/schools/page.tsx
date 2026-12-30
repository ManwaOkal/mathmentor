import Link from 'next/link'
import DemoPage from '@/components/landing/DemoPage'
import type { DemoStep } from '@/components/landing/DemoSteps'
import SchoolDemo from '@/components/landing/SchoolScreens'

const STEPS: DemoStep[] = [
  {
    title: 'Invite Your Teachers',
    text: 'Type a teacher’s name and send them their link on WhatsApp or by email. Each link works once, so only the people you invite can join.',
    demo: <SchoolDemo start="invites" />,
    note: { paper: 'yellow', sketch: 'climb', formula: 'climbing' },
  },
  {
    title: 'What Your Teachers See',
    text: 'They open the link, create an account and confirm their email. Then they make their classes and lessons.',
    demo: <SchoolDemo start="join" />,
    note: { paper: 'pink', sketch: 'waves', formula: 'sine' },
  },
  {
    title: 'One Code for Your Students',
    text: 'Your school gets its own code. Students sign up, enter it and pick their class.',
    demo: <SchoolDemo start="students" />,
    note: { paper: 'green', sketch: 'strips', formula: 'area' },
  },
  {
    title: 'See Who Teaches What',
    text: 'See how many students you have, and every teacher with their classes. Make a colleague an administrator to share the work.',
    demo: <SchoolDemo start="school" />,
    note: { paper: 'purple', sketch: 'peak', formula: 'flat' },
  },
]

export default function SchoolsPage() {
  return (
    <DemoPage
      title="Your whole school, in one place"
      intro="Bring in your teachers, share one code with your students and see who teaches what"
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
