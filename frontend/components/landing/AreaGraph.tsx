import { Maximize2 } from 'lucide-react'
import { Maths, pressable, Sup, V } from './demoUi'

/**
 * The area under y = x² from 0 to 3.
 *  strips  right-hand strips, `strips` of them
 *  area    the exact area
 *  sliver  the exact area with one thin strip at its right edge
 *  ask     the area from 0 to 2 that the visitor is asked for
 * and the other curves that come up in the visitor's own questions
 */
export type GraphState = { mode: 'strips'; strips: number } | { mode: 'area' | 'sliver' | 'ask' | ExtraName }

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

/** One curve drawn across the whole graph, with its area filled in above and below the axis. */
function drawExtra(f: (x: number) => number, from: number, to: number, low: number, high: number) {
  const toX = (x: number) => X(0) + ((x - from) / (to - from)) * 168
  const toY = (y: number) => 122 - ((y - low) / (high - low)) * 112
  const points = Array.from({ length: 81 }, (_, n) => from + ((to - from) * n) / 80)
  const trace = (g: (x: number) => number) => points.map((x) => `L${toX(x).toFixed(1)} ${toY(g(x)).toFixed(1)}`).join('')
  const close = (g: (x: number) => number) => `M${toX(from)} ${toY(0)}${trace(g)}L${toX(to)} ${toY(0)}Z`
  return {
    curve: trace(f).replace('L', 'M'),
    above: close((x) => Math.max(f(x), 0)),
    below: close((x) => Math.min(f(x), 0)),
    axis: toY(0),
  }
}

type ExtraName = 'wave' | 'speed' | 'bell'
const EXTRAS: Record<ExtraName, ReturnType<typeof drawExtra> & { curveLabel: React.ReactNode; result: string }> = {
  wave: {
    ...drawExtra(Math.sin, 0, 2 * Math.PI, -1.15, 1.5),
    curveLabel: <><V>y</V> = sin <V>x</V></>,
    result: '2 − 2 = 0',
  },
  speed: {
    ...drawExtra((t) => 8 * t * Math.exp(-0.55 * t), 0, 8, 0, 6.8),
    curveLabel: 'Speed over time',
    result: 'Area = distance',
  },
  bell: {
    ...drawExtra((x) => Math.exp(-x * x), -2.4, 2.4, 0, 1.35),
    curveLabel: <><V>y</V> = <V>e</V><Sup>−<V>x</V>²</Sup></>,
    result: 'Area ≈ 1.77',
  },
}
const EXTRA_NAMES = Object.keys(EXTRAS) as ExtraName[]
const isExtra = (mode: string): mode is ExtraName => mode in EXTRAS

const fade = (on: boolean) => ({ opacity: on ? 1 : 0, transition: 'opacity 500ms ease' })

export default function AreaGraph({ graph, solved, onExplore }: { graph: GraphState; solved: boolean; onExplore: () => void }) {
  const { mode } = graph
  const extra = isExtra(mode) ? EXTRAS[mode] : null
  const strips = graph.mode === 'strips' ? graph.strips : 0

  return (
    <button
      type="button"
      onClick={onExplore}
      aria-label="Explore the graph"
      className={`${pressable} group relative mx-2 mb-1.5 flex h-[108px] flex-none items-end gap-3 rounded-md px-1 pb-1 text-left hover:bg-white active:scale-[0.99] sm:mx-1.5 sm:h-auto sm:min-h-0 sm:flex-1 sm:flex-col sm:items-stretch sm:gap-0 sm:px-1.5`}
    >
      <span className="absolute right-1 top-1 z-10 flex items-center gap-1 rounded bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white shadow-sm group-hover:bg-blue-700 sm:left-4 sm:right-auto sm:top-0.5 sm:px-1.5 sm:py-0.5 sm:text-[10px]">
        <Maximize2 className="h-2.5 w-2.5" aria-hidden="true" />
        Explore
      </span>
      <svg viewBox="0 0 190 136" className="h-full w-auto flex-none sm:h-auto sm:min-h-0 sm:w-full sm:flex-1" aria-hidden="true">
        <g style={fade(!extra)}>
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
        </g>

        {EXTRA_NAMES.map((name) => {
          const { curve, above, below, axis } = EXTRAS[name]
          return (
            <g key={name} style={fade(mode === name)}>
              <path d={above} fill="#93c5fd" />
              <path d={below} fill="#fca5a5" />
              <path d={curve} fill="none" stroke="#1d4ed8" strokeWidth="2.2" strokeLinecap="round" />
              <path d={`M${X(0)} 4 V122 M${X(0)} ${axis} H186`} fill="none" stroke="#64748b" strokeWidth="1.1" />
            </g>
          )
        })}
      </svg>

      <span className="flex min-w-0 flex-1 flex-col gap-1 pb-3 sm:w-full sm:flex-none sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-2 sm:gap-y-0 sm:pb-0 text-[12px] text-slate-600 sm:text-[11px]">
        <Maths>
          {extra ? extra.curveLabel : <><V>y</V> = <V>x</V><Sup>2</Sup></>}
        </Maths>
        <span className="font-semibold tabular-nums text-slate-900">
          {graph.mode === 'strips' && `${strips} strips ≈ ${estimate(strips)}`}
          {(mode === 'area' || mode === 'sliver') && 'Area = 9'}
          {mode === 'ask' && (solved ? 'Area = 8/3' : 'Area = ?')}
          {extra?.result}
        </span>
      </span>
    </button>
  )
}
