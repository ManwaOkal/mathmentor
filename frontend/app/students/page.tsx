import DemoPage from '@/components/landing/DemoPage'
import type { DemoStep } from '@/components/landing/DemoSteps'
import StudentDemo from '@/components/landing/StudentScreens'

const STEPS: DemoStep[] = [
  {
    title: 'Join Classroom',
    text: 'Enter a simple code from your teacher to access assigned activities instantly.',
    demo: <StudentDemo start="join" />,
    note: { paper: 'yellow', sketch: 'tangent', formula: 'power' },
  },
  {
    title: 'View Your Classes',
    text: 'See all classes you are enrolled in and click on a class to complete the activities assigned by your teacher.',
    demo: <StudentDemo start="classes" />,
    note: { paper: 'blue', sketch: 'strips', formula: 'area' },
  },
  {
    title: 'View Assigned Activities',
    text: 'After selecting a class, view and complete all activities planned by your teacher. See your progress and track which activities you\'ve finished.',
    demo: <StudentDemo start="activities" />,
    note: { paper: 'pink', sketch: 'waves', formula: 'sine' },
  },
  {
    title: 'Start Learning',
    text: 'Work through the lesson your teacher planned, one step at a time. Ask questions and get instant, personalized help.',
    demo: <StudentDemo start="lesson" />,
    note: { paper: 'green', sketch: 'peak', formula: 'flat' },
  },
  {
    title: 'Track Progress',
    text: 'Monitor understanding, get insights, and improve learning strategies over time.',
    demo: <StudentDemo start="feedback" />,
    note: { paper: 'purple', sketch: 'climb', formula: 'climbing' },
  },
]

export default function StudentsPage() {
  return (
    <DemoPage
      audience="Students"
      title="Learn in just a few clicks"
      intro="Simple, intuitive workflow for students"
      notes={[
        { paper: 'yellow', sketch: 'peak', formula: 'flat' },
        { paper: 'blue', sketch: 'points', formula: 'limit' },
      ]}
      steps={STEPS}
    />
  )
}
