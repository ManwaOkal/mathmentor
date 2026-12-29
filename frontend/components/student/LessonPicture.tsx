import type { LessonDiagram, LessonExtras } from '@/lib/lesson'
import Exponents from './Exponents'
import FunctionGraph, { short, ticks } from './FunctionGraph'

/** The pictures MathMentor can draw to go with a reply. */

const BLUE = '#1d4ed8'
const INK = '#334155'

export const hasPicture = (extras?: LessonExtras) => Boolean(extras?.graph || extras?.diagram)

export default function LessonPicture({ extras }: { extras?: LessonExtras }) {
  return (
    <div className="space-y-3">
      {extras?.graph && <FunctionGraph graph={extras.graph} />}
      {extras?.diagram && <Diagram diagram={extras.diagram} />}
    </div>
  )
}

function Diagram({ diagram }: { diagram: LessonDiagram }) {
  switch (diagram.type) {
    case 'flow':
      return <Flow {...diagram} />
    case 'bars':
      return <Bars {...diagram} />
    case 'line':
      return <NumberLine {...diagram} />
    case 'shape':
      return <Shape {...diagram} />
    default:
      return null // A kind of picture that this version of the page does not know
  }
}

type Of<Type> = Extract<LessonDiagram, { type: Type }>

/** Steps from top to bottom, with arrows between them. */
function Flow({ boxes }: Of<'flow'>) {
  return (
    <ol className="demo-rise m-0 flex max-w-[17rem] list-none flex-col p-0">
      {boxes.map((box, n) => (
        <li key={n} className="flex w-full flex-col items-center">
          {n > 0 && (
            <svg viewBox="0 0 16 26" className="h-[26px] w-4" aria-hidden="true">
              <path d="M8 2V22M3 16.5L8 22.5L13 16.5" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          <span className="w-full rounded-xl border-2 border-blue-200 bg-blue-50 px-4 py-2.5 text-center text-[15px] font-medium leading-snug text-slate-900">
            <Exponents text={box} />
          </span>
        </li>
      ))}
    </ol>
  )
}

function Bars({ labels, values, title }: Of<'bars'>) {
  const highest = Math.max(...values)
  return (
    <figure className="demo-rise m-0" role="img" aria-label={`Bar chart${title ? ` of ${title}` : ''}: ${labels.map((label, n) => `${label} ${short(values[n])}`).join(', ')}`}>
      {title && <figcaption className="mb-2 text-[13px] font-semibold text-slate-700">{title}</figcaption>}
      <div className="flex h-36 items-end gap-1.5 border-b-2 border-slate-400 px-1">
        {values.map((value, n) => (
          <div key={n} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <span className="text-[11px] tabular-nums text-slate-700">{short(value)}</span>
            <span className="w-full max-w-[3.5rem] rounded-t bg-blue-600" style={{ height: `${(value / highest) * 84}%` }} />
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 px-1 pt-1">
        {labels.map((label, n) => (
          <span key={n} className="min-w-0 flex-1 break-words text-center text-[12px] leading-tight text-slate-700">
            <Exponents text={label} />
          </span>
        ))}
      </div>
    </figure>
  )
}

function NumberLine({ from, to, marks = [], shade }: Of<'line'>) {
  const toX = (value: number) => 18 + ((value - from) / (to - from)) * 264
  // Labels that would touch the one before them move up a row
  const rows: number[] = []
  const placed = [...marks]
    .sort((a, b) => a.at - b.at)
    .map(({ at, label }) => {
      const text = label ?? short(at)
      const half = text.length * 3.1 + 3
      const x = Math.max(half, Math.min(300 - half, toX(at)))
      const free = rows.findIndex((end) => end < x - half)
      const row = free < 0 ? rows.length : free
      rows[row] = x + half
      return { at, text, x, row }
    })
  const line = 26 + rows.length * 14
  const described = [...marks.map(({ at, label }) => `${label ?? 'a point'} at ${short(at)}`), ...(shade ? [`shaded from ${short(shade[0])} to ${short(shade[1])}`] : [])]
  return (
    <svg viewBox={`0 0 300 ${line + 26}`} className="demo-rise w-full" role="img" aria-label={`Number line from ${short(from)} to ${short(to)}: ${described.join(', ')}`}>
      {shade && <rect x={toX(shade[0])} width={toX(shade[1]) - toX(shade[0])} y={line - 6} height="12" rx="2" fill="#93c5fd" />}
      <path d={`M6 ${line}H294M10 ${line - 4}L5 ${line}L10 ${line + 4}M290 ${line - 4}L295 ${line}L290 ${line + 4}`} fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {ticks(from, to).map((value) => (
        <g key={value}>
          <line x1={toX(value)} x2={toX(value)} y1={line - 4} y2={line + 4} stroke={INK} strokeWidth="1.2" />
          <text x={toX(value)} y={line + 18} fontSize="10.5" textAnchor="middle" fill={INK}>{short(value)}</text>
        </g>
      ))}
      {placed.map(({ at, text, x, row }, n) => (
        <g key={n}>
          {row > 0 && <line x1={toX(at)} x2={toX(at)} y1={line - 6} y2={line - 8 - row * 14} stroke="#94a3b8" strokeWidth="0.8" />}
          <circle cx={toX(at)} cy={line} r="4.2" fill={BLUE} stroke="white" strokeWidth="1.2" />
          <text x={x} y={line - 11 - row * 14} fontSize="11.5" fontWeight="600" textAnchor="middle" fill={BLUE} stroke="white" strokeWidth="3" paintOrder="stroke">{text}</text>
        </g>
      ))}
    </svg>
  )
}

/** A triangle, rectangle, circle or other figure, drawn to scale. */
function Shape({ points, sides = [], right_angle, circle }: Of<'shape'>) {
  const corners = Object.values(points)
  const center = circle && points[circle.center]
  const reach = circle && center ? [[center[0] - circle.radius, center[1] - circle.radius], [center[0] + circle.radius, center[1] + circle.radius]] : []
  const xs = [...corners, ...reach].map(([x]) => x)
  const ys = [...corners, ...reach].map(([, y]) => y)
  const [left, bottom] = [Math.min(...xs), Math.min(...ys)]
  const [wide, tall] = [Math.max(...xs) - left, Math.max(...ys) - bottom]
  const scale = Math.min(232 / (wide || 1e-9), 160 / (tall || 1e-9))
  const height = tall * scale + 52
  const at = ([x, y]: readonly number[]): [number, number] => [150 + (x - left - wide / 2) * scale, height - 26 - (y - bottom) * scale]

  const middle = [corners.reduce((sum, [x]) => sum + x, 0) / corners.length, corners.reduce((sum, [, y]) => sum + y, 0) / corners.length]
  const [mx, my] = at(middle)
  /** Away from the middle of the figure, so that names stay clear of the lines */
  const outside = ([x, y]: [number, number], far: number, [dx, dy] = [x - mx, y - my]): [number, number] => {
    const long = Math.hypot(dx, dy)
    return long < 1 ? [x, y - far] : [x + (dx / long) * far, y + (dy / long) * far]
  }

  const square = (() => {
    const corner = right_angle && points[right_angle]
    if (!corner) return null
    const ways = sides.filter(({ ends }) => ends.includes(right_angle)).map(({ ends }) => {
      const other = at(points[ends[0] === right_angle ? ends[1] : ends[0]])
      const [x, y] = at(corner)
      const long = Math.hypot(other[0] - x, other[1] - y)
      return [(other[0] - x) / long, (other[1] - y) / long]
    })
    if (ways.length !== 2 || Math.abs(ways[0][0] * ways[1][0] + ways[0][1] * ways[1][1]) > 0.02) return null
    const [x, y] = at(corner)
    const [[ax, ay], [bx, by]] = ways.map(([dx, dy]) => [dx * 11, dy * 11])
    return `M${x + ax} ${y + ay}L${x + ax + bx} ${y + ay + by}L${x + bx} ${y + by}`
  })()

  const named = { fontSize: 13, textAnchor: 'middle', dominantBaseline: 'central', stroke: 'white', strokeWidth: 3.5, paintOrder: 'stroke' } as const
  const described = [
    ...(circle ? [`circle with center ${circle.center} and radius ${short(circle.radius)}`] : []),
    ...sides.map(({ ends, label }) => `line ${ends.join('')}${label ? ` labelled ${label}` : ''}`),
  ]
  return (
    <svg viewBox={`0 0 300 ${height}`} className="demo-rise w-full" role="img" aria-label={`Diagram: ${described.join(', ')}`}>
      {circle && center && <circle cx={at(center)[0]} cy={at(center)[1]} r={circle.radius * scale} fill="#eff6ff" stroke={BLUE} strokeWidth="2" />}
      {square && <path d={square} fill="none" stroke={INK} strokeWidth="1.3" />}
      {sides.map(({ ends: [a, b] }, n) => (
        <path key={n} d={`M${at(points[a]).join(' ')}L${at(points[b]).join(' ')}`} stroke={BLUE} strokeWidth="2.2" strokeLinecap="round" />
      ))}
      {sides.map(({ ends: [a, b], label }, n) => {
        if (!label) return null
        const [[ax, ay], [bx, by]] = [at(points[a]), at(points[b])]
        const half: [number, number] = [(ax + bx) / 2, (ay + by) / 2]
        // Straight out from the side, on the side away from the middle
        const across: [number, number] = [ay - by, bx - ax]
        const away = across[0] * (half[0] - mx) + across[1] * (half[1] - my) >= 0 ? 1 : -1
        const [x, y] = outside(half, 9 + label.length * 2.6 * Math.abs(across[0] / (Math.hypot(...across) || 1)), [across[0] * away, across[1] * away])
        return <text key={n} x={x} y={y} {...named} fill={INK}>{label}</text>
      })}
      {Object.entries(points).map(([name, point]) => {
        const [x, y] = outside(at(point), 14)
        return (
          <g key={name}>
            <circle cx={at(point)[0]} cy={at(point)[1]} r="3" fill={BLUE} />
            <text x={x} y={y} {...named} fontWeight="700" fill={BLUE}>{name}</text>
          </g>
        )
      })}
    </svg>
  )
}
