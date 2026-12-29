import { JOIN_CODE } from './demoUi'
import { BOX_LESSON } from './lessons/box'
import { COASTER_LESSON } from './lessons/coaster'
import { SOLIDS_LESSON } from './lessons/solids'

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

export const STYLES = ['Guided', 'Socratic', 'Direct', 'Discovery'] as const
export type Style = (typeof STYLES)[number]

export interface Room {
  name: string
  about: string
  code: string
  activities: Activity[]
  /** Instructions and notes for the activity a teacher writes in the demo */
  description: string
  notes: string
  /** How the tutor would open that activity in each teaching style */
  openings: Record<Style, string>
}

// The first activity in each room is the one the teacher writes in the demo
export const ROOMS: Room[] = [
  {
    name: 'Calculus: Areas and Volumes',
    about: 'Slice it thin, add it all up, and see why integrals work.',
    code: JOIN_CODE,
    description: 'Spin the curve first. Let students guess the volume before using an integral.',
    notes: 'volumes-notes.pdf',
    openings: {
      Guided: '“Let’s take the first slice together. What shape is it when you look at it face on?”',
      Socratic: '“You know the volume of a cylinder. Could something you know help with a shape that isn’t one?”',
      Direct: '“Each slice is a disk with radius y, so its area is πy². Integrate that from 0 to 4.”',
      Discovery: '“Try 4 slices, then 8, then 40. Write down each total and tell me what you notice.”',
    },
    activities: [
      {
        id: 'solids',
        title: SOLIDS_LESSON.title,
        topic: 'Volumes of revolution',
        about: 'Spin y = √x into a vase, then find how much it holds.',
        level: 'Advanced',
        plan: SOLIDS_LESSON.plan,
        score: 96,
        feedback:
          'Millicent saw by herself that thinner slices fit better, and set up the integral with almost no help. She is ready to spin the area between two curves.',
      },
      {
        id: 'area',
        title: 'Area Under a Curve',
        topic: 'Definite integrals',
        about: 'From strips to the definite integral, and why it works.',
        level: 'Intermediate',
        plan: ['Estimate with strips', 'Make the strips thinner', 'Integrate to get it exactly', 'Explain why it works'],
        score: 90,
        feedback: 'She noticed that strips can give too much, and asked why an antiderivative gives an area. Give her one that dips below the axis next.',
      },
      {
        id: 'distance',
        title: 'How Far Did It Go?',
        topic: 'Applications',
        about: 'Find the distance a car travels from the graph of its speed.',
        level: 'Intermediate',
        plan: ['Read the speed graph', 'Shade the distance', 'Integrate the speed'],
        score: 90,
        feedback: 'She connected area with distance straight away. Her units went missing in the last step, so ask her to write them in every line.',
      },
    ],
  },
  {
    name: 'Calculus: Rates of Change',
    about: 'Slopes, derivatives and finding the best of something.',
    code: '2B8F1D',
    description: 'Fold a real box first. Let students guess the best cut before using a derivative.',
    notes: 'derivative-notes.pdf',
    openings: {
      Guided: '“Let’s fold the first box together. If we cut 1 cm from each corner, how wide is the base?”',
      Socratic: '“A taller box, or a wider one? How could you find out which holds more?”',
      Direct: '“Write the volume in terms of x, differentiate it, and set the result equal to 0.”',
      Discovery: '“Try five different cuts and write down each volume. What do you notice?”',
    },
    activities: [
      {
        id: 'box',
        title: BOX_LESSON.title,
        topic: 'Optimization',
        about: 'Fold the biggest box you can from one square of card.',
        level: 'Intermediate',
        plan: BOX_LESSON.plan,
        score: 96,
        feedback: 'Millicent ruled out x = 6 because no card would be left, before being asked. She is ready for problems where she writes the equation herself.',
      },
      {
        id: 'coaster',
        title: COASTER_LESSON.title,
        topic: 'Derivatives',
        about: 'Use the sign of the slope to tell when a ride goes up or down.',
        level: 'Intermediate',
        plan: COASTER_LESSON.plan,
        score: 90,
        feedback: 'She explained why the slope is 0 at the top of a hill, and what its sign means on each side. She sometimes gives the height when asked for the slope, so ask for both.',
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
    said: 'Why do I have to square the y?',
    goingOn: 'They look at the curve, and forget that every slice is a full circle.',
    help: 'Praise the question. Have them take out one slice and name its shape.',
    before: 'The volume of revolution is given by V = π∫y² dx, since each cross section has area πy².',
    after: 'That’s the question to ask! Take one thin slice out of the vase and look at it face on. What shape is it, and how do you find its area?',
  },
  {
    situation: 'Almost correct',
    said: 'The derivative of (3x + 1)² is 2(3x + 1).',
    goingOn: 'They did the outside, but forgot the chain rule for what is inside.',
    help: 'Say what they got right first. Then have them multiply it out and compare.',
    before: 'Not quite. By the chain rule, the derivative is 6(3x + 1).',
    after: 'You handled the square perfectly. Now look inside the brackets. When x goes up by 1, how much does 3x + 1 go up by?',
  },
  {
    situation: 'Guessing',
    said: 'Is it 8π? Or 16π? Maybe 4π?',
    goingOn: 'They are trying numbers without a method.',
    help: 'Slow them down. Ask about one slice, and how they know its radius.',
    before: 'The answer is 8π. Integrate πx from 0 to 4 to get πx²/2.',
    after: 'One of those is right, but let’s build it so you can be sure. Take just the last slice, at x = 4. What is its radius, and how do you know?',
  },
]
