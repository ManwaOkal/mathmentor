/** Names for a school's grades and classes, so that nobody has to type them. */

const numbered = (word: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, n) => `${word} ${from + n}`)

// Form 4 is the last class on Kenya's old system, and finishes in 2027
const GRADE_SETS = [
  { label: 'Junior school', names: numbered('Grade', 7, 9) },
  { label: 'Senior school', names: [...numbered('Grade', 10, 12), 'Form 4'] },
]

const LETTERS = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
export const CLASS_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8]
export const MOST_CLASSES = 12

const same = (one: string, other: string) => one.toLowerCase() === other.toLowerCase()
const has = (names: string[], name: string) => names.some((other) => same(other, name))

/** The grades a school can still add. */
export const gradeChoices = (taken: string[]) =>
  GRADE_SETS.map((set) => ({ ...set, names: set.names.filter((name) => !has(taken, name)) })).filter((set) => set.names.length)

/** Youngest first. Form 1 follows Grade 8, and grades with other names come last, by name. */
export function byGrade(one: { name: string }, other: { name: string }) {
  const place = ({ name }: { name: string }) => {
    const [, word, number] = name.match(/^(grade|form) (\d+)$/i) ?? []
    return word ? Number(number) + (word.toLowerCase() === 'form' ? 8.5 : 0) : 100
  }
  return place(one) - place(other) || byName(one, other)
}

/** "9B" comes before "10A". */
export const byName = (one: { name: string }, other: { name: string }) => one.name.localeCompare(other.name, undefined, { numeric: true })

/** "9A" for Grade 9, "9 East" when a class goes by a word, and "Nursery A" when the grade has no number. */
export function className(grade: string, section: string) {
  const number = grade.match(/\d+$/)?.[0]
  return number && section.length === 1 ? number + section : `${number ?? grade} ${section}`
}

export const lettersFor = (count: number) => LETTERS.slice(0, count)

/** What was typed, such as "East, West". */
export const splitNames = (typed: string) =>
  typed
    .split(',')
    .map((name) => name.trim())
    .filter((name, index, all) => name && all.findIndex((other) => same(other, name)) === index)

/** The next class by letter, or nothing in a grade whose classes have other names. */
export function nextClass(grade: string, classes: string[]) {
  const byLetter = LETTERS.map((letter) => className(grade, letter))
  if (classes.length && !classes.some((name) => has(byLetter, name))) return undefined
  return byLetter.find((name) => !has(classes, name))
}
