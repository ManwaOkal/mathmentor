import { CLASS_NAME, JOIN_CODE } from './demoUi'

/** The classrooms, students and examples in the teacher demo. All of them are made up. */

export interface Activity {
  id: string
  title: string
  topic: string
  about: string
  level: string
  plan: string[]
  /** How the strongest student did, and what MathMentor noticed */
  score: number
  feedback: string
}

export interface Room {
  name: string
  about: string
  code: string
  activities: Activity[]
  /** Instructions and notes for the activity a teacher writes in the demo */
  description: string
  notes: string
}

// The first activity in each room is the one the teacher writes in the demo
export const ROOMS: Room[] = [
  {
    name: CLASS_NAME,
    about: 'From strips under a curve to the exact area, and why it works.',
    code: JOIN_CODE,
    description: 'Start with strips, then integrate. Let students ask why before giving them the rule.',
    notes: 'integration-notes.pdf',
    activities: [
      {
        id: 'area',
        title: 'Area Under a Curve',
        topic: 'Definite integrals',
        about: 'From strips to the definite integral, and why it works.',
        level: 'Intermediate',
        plan: ['Estimate with strips', 'Make the strips thinner', 'Integrate to get it exactly', 'Explain why it works'],
        score: 96,
        feedback:
          'Millicent noticed by herself that strips give too much, and asked why an antiderivative gives an area. She is ready for areas below the axis.',
      },
      {
        id: 'substitution',
        title: 'Integration by Substitution',
        topic: 'Substitution',
        about: 'Undo the chain rule by choosing a good u.',
        level: 'Advanced',
        plan: ['Recall the chain rule', 'Choose a good u', 'Rewrite the integral', 'Change the limits'],
        score: 90,
        feedback: 'She picks a good u straight away. Twice she kept the old limits after switching to u, so give her two or three definite integrals to practice.',
      },
      {
        id: 'volumes',
        title: 'Volumes of Revolution',
        topic: 'Volumes',
        about: 'Spin a curve around an axis and add up the discs.',
        level: 'Advanced',
        plan: ['Picture one thin disc', 'Find its volume', 'Add up all the discs'],
        score: 90,
        feedback: 'She drew the disc before writing anything down, which kept her setup right. She forgot to square the radius once, then caught it herself.',
      },
    ],
  },
  {
    name: 'Calculus: Rates of Change',
    about: 'Gradients, derivatives and the chain rule.',
    code: '2B8F1D',
    description: 'Slide two points together until the line is a tangent. Let students guess the slope first.',
    notes: 'derivative-notes.pdf',
    activities: [
      {
        id: 'tangent',
        title: 'Slope of a Tangent',
        topic: 'Derivatives',
        about: 'Slide two points together and watch the slope settle.',
        level: 'Intermediate',
        plan: ['Guess the slope', 'Slide the points together', 'Write it as a limit'],
        score: 96,
        feedback: 'Millicent explained in her own words why the slope settles on one value. She is ready to find derivatives from the limit.',
      },
      {
        id: 'chain',
        title: 'The Chain Rule',
        topic: 'Derivatives',
        about: 'Differentiate a function inside another function.',
        level: 'Advanced',
        plan: ['Spot the inner function', 'Differentiate the outside', 'Multiply by the inside'],
        score: 90,
        feedback: 'She finds the inner function quickly. When there are three layers she stops one short, so try a few nested examples.',
      },
      {
        id: 'rates',
        title: 'Related Rates',
        topic: 'Applications',
        about: 'How fast does the water rise as a tank fills?',
        level: 'Advanced',
        plan: ['Draw and label the tank', 'Connect the two rates', 'Solve for the unknown'],
        score: 90,
        feedback: 'She starts with a clear picture and the right equation. Her units went missing in the last step.',
      },
    ],
  },
]

export interface Student {
  name: string
  /** Results in the order of the activities. The strongest student's are with the activities. */
  results?: { score: number; feedback: string }[]
}

export const STUDENTS: Student[] = [
  { name: 'Millicent' },
  {
    name: 'Brian',
    results: [
      { score: 84, feedback: 'Brian sets each problem up well and explains his steps. Small arithmetic slips cost him marks, so ask him to check with an estimate.' },
      { score: 72, feedback: 'He follows an example easily but gets stuck starting a new problem. Ask him to say the first step out loud before he writes.' },
    ],
  },
  {
    name: 'Faith',
    results: [
      { score: 70, feedback: 'Faith gets there with hints and does not give up. The first step is where she needs help, so go over it together.' },
      { score: 58, feedback: 'She is mixing up when to differentiate and when to integrate. Five minutes on what each one tells you would clear up most of it.' },
    ],
  },
]

export const resultsFor = (student: Student, room: Room) =>
  student.results ?? room.activities.map(({ score, feedback }) => ({ score, feedback }))

export const averageOf = (scores: number[]) => Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)

/** Moments a teacher can teach MathMentor from, with its answer before and after. */
export const MOMENTS = [
  {
    situation: 'Confused',
    said: 'Why does an area come from an antiderivative?',
    goingOn: 'They can use the rule, but they don’t see why it gives an area.',
    help: 'Praise the question. Move the right edge by dx and ask how much area was added.',
    before: 'By the Fundamental Theorem of Calculus, the area is F(b) − F(a), where F is an antiderivative. Here that is 9 − 0 = 9.',
    after: 'That’s the question to ask! Slide the right edge over by a tiny dx. You added one thin sliver of area. How tall is it?',
  },
  {
    situation: 'Almost correct',
    said: 'The area under x² from 0 to 2 is 8.',
    goingOn: 'They raised the power, but forgot to divide by the new one.',
    help: 'Say what they got right first. Then have them differentiate x³ and compare.',
    before: 'Not quite. The antiderivative of x² is x³/3, so the area is 8/3.',
    after: 'You’re close, and 2³ is the right place to start. Differentiate x³ for me. Do you get x², or something bigger?',
  },
  {
    situation: 'Guessing',
    said: 'Is it 9? Or 12? Maybe 6?',
    goingOn: 'They are trying numbers without a method.',
    help: 'Slow them down. Ask about one strip, and how they know its height.',
    before: 'The answer is 9. Use the power rule: the integral of x² is x³/3.',
    after: 'One of those is right, but let’s build it so you can be sure. Take just the last strip, from 2 to 3. How tall is it, and how do you know?',
  },
]
