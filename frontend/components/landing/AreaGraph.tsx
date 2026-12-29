import { Maths, Sup, V } from './demoUi'

/**
 * The area under y = x² from 0 to 3.
 *  strips  right-hand strips, `strips` of them
 *  area    the exact area
 *  sliver  the exact area with one thin strip at its right edge
 *  ask     the area from 0 to 2 that the visitor is asked for
 */
export type GraphState = { mode: 'strips'; strips: number } | { mode: 'area' | 'sliver' | 'ask' }

export const STRIP_COUNTS = [3, 6, 12, 24, 48]

const X = (x: number) => 14 + x * 54
const Y = (y: number) => 122 - y * 12
const areaTo = (x: number) => `M${X(0)} ${Y(0)} Q${X(x / 2)} ${Y(0)} ${X(x)} ${Y(x * x)} V${Y(0)} Z`

/** Sum of n right-hand strips under x² on [0, 3]; it closes in on 9. */
const estimate = (n: number) => {
  let total = 0
  for (let k = 1; k <= n; k++) total += (3 / n) * ((3 * k) / n) ** 2
  return Number(total.toFixed(1))
}

const fade = (on: boolean) => ({ opacity: on ? 1 : 0, transition: 'opacity 500ms ease' })

export default function AreaGraph({ graph, solved }: { graph: GraphState; solved: boolean }) {
  const { mode } = graph
  const strips = graph.mode === 'strips' ? graph.strips : 0

  return (
    <div className="flex min-h-0 flex-1 flex-col px-2 pb-2 sm:px-3 sm:pb-2.5">
      <svg viewBox="0 0 190 136" className="min-h-0 w-full flex-1" aria-hidden="true">
        {[3, 6, 9].map((y) => (
          <line key={y} x1={X(0)} x2={X(3.1)} y1={Y(y)} y2={Y(y)} stroke="#e2e8f0" strokeWidth="0.75" />
        ))}

        {STRIP_COUNTS.map((n) => (
          <g key={n} style={fade(strips === n)}>
            {Array.from({ length: n }, (_, k) => {
              const right = (3 * (k + 1)) / n
              return (
                <rect
                  key={k}
                  x={X(right - 3 / n)}
                  y={Y(right * right)}
                  width={(3 / n) * 54}
                  height={right * right * 12}
                  fill="#bfdbfe"
                  stroke="#60a5fa"
                  strokeWidth={n > 12 ? 0.35 : 0.9}
                />
              )
            })}
          </g>
        ))}

        <path d={areaTo(3)} fill="#93c5fd" style={fade(mode === 'area' || mode === 'sliver')} />
        <path d={areaTo(2)} fill={solved ? '#86efac' : '#fcd34d'} style={{ ...fade(mode === 'ask'), transition: 'all 500ms ease' }} />

        <g style={fade(mode === 'sliver')}>
          <rect x={X(3)} y={Y(9)} width="6" height={9 * 12} fill="#f59e0b" />
          <text x={X(3) + 3} y={Y(0) + 11} fontSize="10" textAnchor="middle" fill="#b45309" fontStyle="italic" fontFamily="KaTeX_Math, serif">
            dx
          </text>
        </g>

        <path d={`M${X(0)} ${Y(0)} Q${X(1.55)} ${Y(0)} ${X(3.1)} ${Y(9.61)}`} fill="none" stroke="#1d4ed8" strokeWidth="2.2" strokeLinecap="round" />
        <path d={`M${X(0)} 4 V${Y(0)} H186`} fill="none" stroke="#64748b" strokeWidth="1.1" />
        {[1, 2, 3].map((x) => (
          <text key={x} x={X(x)} y={Y(0) + 11} fontSize="9" textAnchor="middle" fill="#64748b" style={fade(!(x === 3 && mode === 'sliver'))}>
            {x}
          </text>
        ))}
      </svg>

      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[10px] text-slate-600 sm:text-[11px]">
        <Maths>
          <V>y</V> = <V>x</V>
          <Sup>2</Sup>
        </Maths>
        <span className="font-semibold tabular-nums text-slate-900">
          {graph.mode === 'strips' && `${strips} strips ≈ ${estimate(strips)}`}
          {(mode === 'area' || mode === 'sliver') && 'Area = 9'}
          {mode === 'ask' && (solved ? 'Area = 8/3' : 'Area = ?')}
        </span>
      </div>
    </div>
  )
}
