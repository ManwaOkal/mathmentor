/** Plain text with x^2 shown as a raised power, sqrt(x) as a root, and x in italics. */
export default function Exponents({ text }: { text: string }) {
  return (
    <>
      {text
        .replace(/sqrt\((\w+)\)/g, '√$1')
        .replace(/sqrt(?=\()/g, '√')
        .replace(/-(?=[\s\d(.]|x\b)/g, '−')
        .split(/(\^\([^()]*\)|\^−?[\w.]+|[A-Za-z]+)/)
        .map((part, index) =>
          part.startsWith('^') ? (
            <sup key={index}>{part.slice(1).replace(/^\((.*)\)$/, '$1')}</sup>
          ) : part === 'x' ? (
            <i key={index}>x</i>
          ) : (
            part
          )
        )}
    </>
  )
}
