import DemoPage from '@/components/landing/DemoPage'
import type { DemoStep } from '@/components/landing/DemoSteps'
import TeacherDemo from '@/components/landing/TeacherScreens'

const STEPS: DemoStep[] = [
  {
    title: 'Create a Classroom',
    text: 'Set up your classroom and get a unique join code to share with students. Manage multiple classes effortlessly.',
    demo: <TeacherDemo start="classrooms" />,
    note: { paper: 'yellow', sketch: 'points', formula: 'limit' },
  },
  {
    title: 'Create Activities',
    text: 'Choose whether to use your own curriculum materials or general AI knowledge sources. Create engaging learning activities tailored to your class.',
    demo: <TeacherDemo start="create" />,
    note: { paper: 'blue', sketch: 'strips', formula: 'area' },
  },
  {
    title: 'What Your Students See',
    text: 'Your lesson plan becomes a conversation that moves at each student’s pace. This is a sample lesson: answer the question, or press Explore and spin a curve of your own.',
    demo: <TeacherDemo start="lesson" />,
    note: { paper: 'green', sketch: 'vase', formula: 'volume' },
  },
  {
    title: 'Manage Created Activities',
    text: 'View, edit, and organize all your learning activities in one place. Sync activities to students, update content, and manage your classroom curriculum efficiently.',
    demo: <TeacherDemo start="activities" />,
    note: { paper: 'purple', sketch: 'waves', formula: 'sine' },
  },
  {
    title: 'Fine-Tune Your AI Tutor',
    text: 'Customize how the AI responds by providing teaching examples. The AI learns from your style and adapts automatically.',
    demo: <TeacherDemo start="fine-tuning" />,
    note: { paper: 'pink', sketch: 'tangent', formula: 'chain' },
  },
  {
    title: 'Track Individual Progress',
    text: 'See how each student performs across all activities. Identify strengths, weaknesses, and learning patterns to provide targeted support.',
    demo: <TeacherDemo start="progress" />,
    note: { paper: 'orange', sketch: 'climb', formula: 'climbing' },
  },
  {
    title: 'Analytics & Insights',
    text: 'Monitor student engagement, view detailed analytics, and identify learning gaps with comprehensive reports.',
    demo: <TeacherDemo start="analytics" />,
    note: { paper: 'blue', sketch: 'peak', formula: 'bending' },
  },
]

export default function TeachersPage() {
  return (
    <DemoPage
      audience="Teachers"
      title="Powerful tools for educators"
      intro="Create, manage, and track student progress with ease"
      notes={[
        { paper: 'yellow', sketch: 'area', formula: 'area' },
        { paper: 'blue', sketch: 'tangent', formula: 'power' },
      ]}
      steps={STEPS}
    />
  )
}
