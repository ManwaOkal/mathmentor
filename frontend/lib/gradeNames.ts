/** Names for a school's grades and classes, so that nobody has to type them. */

const numbered = (word: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, n) => `${word} ${from + n}`)

// Some schools have both, while they change from one to the other
const GRADE_SETS = [numbered('Grade', 7, 12), numbered('Form', 1, 4)]

const LETTERS = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
export const CLASS_COUNTS = [1, 2, 3, 4, 5, 6]

const same = (one: string, other: string) => one.toLowerCase() === other.toLowerCase()
const has = (names: string[], name: string) => names.some((other) => same(other, name))

/** The grades a school can still add, one set to a line. */
export const gradeChoices = (taken: string[]) => GRADE_SETS.map((set) => set.filter((name) => !has(taken, name))).filter((set) => set.length)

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

/** "9A, 9B, 9C", or "9A, 9B, 9C ... 12F" when there are many. */
export const listOf = (names: string[]) => (names.length <= 12 ? names.join(', ') : `${names.slice(0, 3).join(', ')} ... ${names[names.length - 1]}`)
