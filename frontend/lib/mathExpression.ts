/**
 * Turns text such as "2x^2 + sin(x)" into a function of x, without running it
 * as code. Returns null if the text is not something it understands.
 */

const FUNCTIONS: Record<string, (value: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
  sqrt: Math.sqrt,
  abs: Math.abs,
}

type Fn = (x: number) => number

export function parseExpression(text: string): Fn | null {
  const tokens = text.match(/\d+\.?\d*|\.\d+|[a-z]+|[-+*/^()]|\S/g) ?? []
  let position = 0
  const peek = () => tokens[position]
  const take = (token: string) => peek() === token && ++position > 0
  const expect = (token: string) => {
    if (!take(token)) throw new Error(`Expected ${token}`)
  }

  function sum(): Fn {
    let left = product()
    for (;;) {
      const a = left
      if (take('+')) {
        const b = product()
        left = (x) => a(x) + b(x)
      } else if (take('-')) {
        const b = product()
        left = (x) => a(x) - b(x)
      } else return left
    }
  }

  function product(): Fn {
    let left = signed()
    for (;;) {
      const a = left
      if (take('/')) {
        const b = signed()
        left = (x) => a(x) / b(x)
      } else if (take('*') || /^[\da-z.(]/.test(peek() ?? '')) {
        // A missing sign means multiply, as in 2x or 3(x + 1)
        const b = signed()
        left = (x) => a(x) * b(x)
      } else return left
    }
  }

  // Powers bind tighter than a minus sign, so -x^2 is -(x^2)
  function signed(): Fn {
    if (take('+')) return signed()
    if (take('-')) {
      const value = signed()
      return (x) => -value(x)
    }
    return power()
  }

  function power(): Fn {
    const base = atom()
    if (!take('^')) return base
    const exponent = signed()
    return (x) => Math.pow(base(x), exponent(x))
  }

  function atom(): Fn {
    const token = tokens[position++]
    if (token === undefined) throw new Error('Unexpected end')
    if (token === '(') {
      const inner = sum()
      expect(')')
      return inner
    }
    if (/^\.?\d/.test(token)) {
      const value = Number(token)
      return () => value
    }
    if (token === 'x') return (x) => x
    if (token === 'e') return () => Math.E
    if (token === 'pi') return () => Math.PI
    if (Object.prototype.hasOwnProperty.call(FUNCTIONS, token)) {
      const apply = FUNCTIONS[token]
      expect('(')
      const inner = sum()
      expect(')')
      return (x) => apply(inner(x))
    }
    throw new Error(`Unknown ${token}`)
  }

  try {
    const result = sum()
    return position === tokens.length ? result : null
  } catch {
    return null
  }
}
