/**
 * Gets a tutor's reply ready for the Markdown renderer, which only knows math
 * written between dollar signs.
 *
 * Everything the tutor wrote correctly is left alone. This only
 *  - turns \( \) and \[ \] into dollar signs,
 *  - puts a formula that has a line to itself in the middle of that line,
 *  - keeps prices such as $5 from being read as the start of a formula, and
 *  - adds dollar signs that were left out around LaTeX commands.
 */
export function prepareMath(reply: string): string {
  return reply
    .split(/(```[\s\S]*?(?:```|$)|`[^`\n]+`)/)
    .map((part, index) => (index % 2 ? part : prepareText(part)))
    .join('')
}

const onItsOwnLine = (indent: string, formula: string) => {
  const lines = formula.trim().split('\n').map((line) => indent + line.trim())
  return `${indent}$$\n${lines.join('\n')}\n${indent}$$`
}

function prepareText(text: string): string {
  const source = text
    .replace(/^([ \t]*)\\\[([\s\S]*?)\\\][ \t]*$/gm, (_, indent, formula) => onItsOwnLine(indent, formula))
    .replace(/^([ \t]*)\$\$([^$\n]+)\$\$[ \t]*$/gm, (_, indent, formula) => onItsOwnLine(indent, formula))
    .replace(/\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/g, (_, display, inline) => `$${(display ?? inline).trim()}$`)

  let ready = ''
  let words = ''
  const add = (formula: string) => {
    ready += wrapCommands(words) + formula
    words = ''
  }
  for (let at = 0; at < source.length; ) {
    if (source[at] === '\\') {
      words += source.slice(at, at + 2)
      at += 2
    } else if (source[at] !== '$') {
      words += source[at++]
    } else {
      const formula = formulaAt(source, at)
      if (formula) {
        add(formula.shown)
        at += formula.length
      } else {
        add('\\$')
        at++
      }
    }
  }
  add('')
  return ready
}

/** The formula that starts at this dollar sign, or null if it is only a dollar sign. */
function formulaAt(source: string, at: number): { shown: string; length: number } | null {
  if (source.startsWith('$$', at)) {
    const end = source.indexOf('$$', at + 2)
    return end > at + 2 ? { shown: source.slice(at, end + 2), length: end + 2 - at } : null
  }

  const rest = source.slice(at + 1)
  const closed = /^((?:\\[\s\S]|[^\\$])*)\$/.exec(rest)
  if (closed) {
    const [, inside] = closed
    const wordy = /(?<![\\a-zA-Z])(?!sin|cos|tan|log|exp)[a-zA-Z]{3,}/.test(inside.replace(/\{[^{}]*\}/g, ''))
    const price = /^\d/.test(inside) && (wordy || /[\s(]$/.test(inside) || /^\d/.test(rest.slice(closed[0].length)))
    if (inside.trim() && !/\n\s*\n/.test(inside) && !price) return { shown: `$${inside.trim()}$`, length: closed[0].length + 1 }
    return null
  }

  // The closing dollar sign was left out: end the formula where the math ends
  const run = /^[A-Za-z\\][^\s$]*(?:\s*[-+*/=<>]\s*[^\s$]+)*/.exec(rest)?.[0].replace(/[.,;:!?]+$/, '')
  return run && (run.length === 1 || /[-+*/=<>^_\\]/.test(run)) ? { shown: `$${run}$`, length: run.length + 1 } : null
}

/** Puts dollar signs around LaTeX commands that have none. */
function wrapCommands(words: string): string {
  return words.replace(
    /\\begin\{(\w+\*?)\}[\s\S]*?\\end\{\1\}|[^\s$(),;]*\\[a-zA-Z]{2,}(?:\{(?:[^{}]|\{[^{}]*\})*\}|[^\s$,;:!?{}])*/g,
    (found) => {
      const [, formula, after] = /^([\s\S]*?)([.)]*)$/.exec(found) ?? [found, found, '']
      return `$${formula.replace(/\s*\n\s*/g, ' ')}$${after}`
    }
  )
}
