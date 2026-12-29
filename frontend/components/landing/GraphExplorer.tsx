'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Brain, MoveHorizontal } from 'lucide-react'
import { Maths, pressable, Screen, Sup, V } from './demoUi'

/**
 * A graph the visitor can play with: pick a curve, drag the right edge, and
 * change how many strips fill the area. The totals are worked out as they go.
 */

interface Curve {
  id: string
  label: React.ReactNode
  f: (x: number) => number
  /** The exact area from 0 to x */
  area: (x: number) => number
}

// All of these rise from left to right, so strips drawn to their right edge always give too much
const CURVES: Curve[] = [
  { id: 'square', label: <><V>x</V><Sup>2</Sup></>, f: (x) => x * x, area: (x) => x ** 3 / 3 },
  { id: 'root', label: <>√<V>x</V></>, f: Math.sqrt, area: (x) => (2 / 3) * x ** 1.5 },
  { id: 'exp', label: <><V>e</V><Sup><V>x</V></Sup></>, f: Math.exp, area: (x) => Math.exp(x) - 1 },
]

const MAX_X = 3
const MIN_EDGE = 0.5
const MAX_STRIPS = 60
const LEFT = 16
const TOP = 10
/** How far along x the graph is drawn, a little past the furthest edge */
const DRAWN_TO = 3.15
const twoPlaces = (value: number) => value.toFixed(2)

function comment(strips: number, tooBig: number) {
  if (strips === 1) return 'One strip, as tall as the curve at its right edge. Most of it pokes out. Try adding more.'
  if (tooBig < 0.1) return 'You can hardly see the gap now. Keep going forever and you have the integral.'
  if (strips < 10) return 'See the corners above the curve? That extra bit is why the total is too big.'
  return 'The corners are shrinking, so the total is closing in on the exact area.'
}

export default function GraphExplorer({ onClose }: { onClose: () => void }) {
  const plotRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  // Drawn to the size of the space it has, which is tall on a phone and wide on a laptop
  const [plot, setPlot] = useState({ width: 440, height: 156 })
  const [curve, setCurve] = useState(CURVES[0])
  const [edge, setEdge] = useState(3)
  const [strips, setStrips] = useState(6)

  useEffect(() => {
    const box = plotRef.current
    if (!box || !('ResizeObserver' in window)) return
    const observer = new ResizeObserver(() => {
      if (box.clientWidth && box.clientHeight) setPlot({ width: box.clientWidth, height: box.clientHeight })
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const RIGHT = plot.width - 16
  const BOTTOM = plot.height - 18
  const toX = (x: number) => LEFT + (x / DRAWN_TO) * (RIGHT - LEFT)
  const fromX = (px: number) => ((px - LEFT) / (RIGHT - LEFT)) * DRAWN_TO
  const top = curve.f(DRAWN_TO)
  const toY = (y: number) => BOTTOM - (y / top) * (BOTTOM - TOP)
  const width = edge / strips
  const heights = Array.from({ length: strips }, (_, n) => curve.f(width * (n + 1)))
  const total = heights.reduce((sum, height) => sum + height * width, 0)
  const exact = curve.area(edge)
  const path = Array.from({ length: 121 }, (_, n) => {
    const x = (DRAWN_TO * n) / 120
    return `${n ? 'L' : 'M'}${toX(x).toFixed(1)} ${toY(curve.f(x)).toFixed(1)}`
  }).join('')

  const moveEdge = (x: number) => setEdge(Math.min(MAX_X, Math.max(MIN_EDGE, Math.round(x * 20) / 20)))

  const drag = (event: React.PointerEvent<SVGGElement>) => {
    const matrix = svgRef.current?.getScreenCTM()
    if (!matrix || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    moveEdge(fromX(new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()).x))
  }

  return (
    <Screen label="A graph to explore: drag the edge of the area and change the number of strips">
      <div className="flex h-10 flex-shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 text-[12px] sm:h-9 sm:px-3.5 sm:text-xs">
        <button type="button" onClick={onClose} className={`${pressable} -m-1 flex items-center gap-1.5 rounded p-1 font-medium text-slate-700 hover:bg-slate-100`}>
          <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span>Back<span className="hidden sm:inline"> to the lesson</span></span>
        </button>
        <div role="group" aria-label="Curve" className="flex items-center gap-1">
          <Maths><V>y</V> =</Maths>
          {CURVES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setCurve(option)}
              aria-pressed={option === curve}
              className={`${pressable} h-7 min-w-[38px] rounded border px-1.5 sm:h-6 ${
                option === curve ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500'
              }`}
            >
              <Maths>{option.label}</Maths>
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 bg-white p-3.5 sm:gap-2 sm:px-4 sm:py-3">
        <div ref={plotRef} className="relative min-h-0 flex-1">
          <svg ref={svgRef} viewBox={`0 0 ${plot.width} ${plot.height}`} className="absolute inset-0 h-full w-full">
            {heights.map((height, n) => (
              <rect
                key={n}
                x={toX(width * n)}
                y={toY(height)}
                width={toX(width) - toX(0)}
                height={BOTTOM - toY(height)}
                fill="#bfdbfe"
                stroke="#60a5fa"
                strokeWidth={strips > 24 ? 0.4 : 1}
              />
            ))}
            <path d={path} fill="none" stroke="#1d4ed8" strokeWidth="2.4" strokeLinecap="round" />
            <path d={`M${LEFT} ${TOP - 4}V${BOTTOM}H${RIGHT + 6}`} fill="none" stroke="#64748b" strokeWidth="1.1" />
            {[1, 2, 3].map((x) => (
              <text key={x} x={toX(x)} y={BOTTOM + 13} fontSize="10" textAnchor="middle" fill="#64748b">{x}</text>
            ))}

            {/* The wide clear strip makes the edge easy to catch with a finger */}
            <g
              role="slider"
              tabIndex={0}
              aria-label="Right edge of the area"
              aria-valuemin={MIN_EDGE}
              aria-valuemax={MAX_X}
              aria-valuenow={edge}
              className="group cursor-ew-resize touch-none focus:outline-none"
              onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
              onPointerMove={drag}
              onKeyDown={(event) => {
                const by = { ArrowLeft: -0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowUp: 0.1 }[event.key]
                if (!by) return
                event.preventDefault()
                moveEdge(edge + by)
              }}
            >
              <rect x={toX(edge) - 20} y="0" width="40" height={plot.height} fill="transparent" />
              <line x1={toX(edge)} x2={toX(edge)} y1={TOP - 4} y2={BOTTOM} stroke="#f59e0b" strokeWidth="2" />
              <circle cx={toX(edge)} cy={(TOP + BOTTOM) / 2} r="10" fill="#f59e0b" stroke="#fff" strokeWidth="2" className="group-focus-visible:stroke-blue-600" />
              <MoveHorizontal x={toX(edge) - 6} y={(TOP + BOTTOM) / 2 - 6} width="12" height="12" color="#fff" strokeWidth={2.5} aria-hidden="true" />
            </g>
          </svg>
        </div>

        <label className="flex items-center gap-2 text-[12px] font-medium text-slate-900 sm:gap-3 sm:text-[11px]">
          <span className="w-[52px] tabular-nums sm:w-[58px]">{strips} {strips === 1 ? 'strip' : 'strips'}</span>
          <input
            type="range"
            min={1}
            max={MAX_STRIPS}
            value={strips}
            onChange={(event) => setStrips(Number(event.target.value))}
            aria-label="Number of strips"
            className="h-4 min-w-0 flex-1 cursor-pointer accent-blue-600"
          />
        </label>

        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ['Strips add up to', twoPlaces(total), 'text-blue-700'],
            [`Exact area, 0 to ${Number(edge.toFixed(2))}`, twoPlaces(exact), 'text-slate-900'],
            ['Too big by', twoPlaces(total - exact), 'text-amber-700'],
          ].map(([label, value, tone]) => (
            <div key={value + tone} className="flex flex-col justify-between gap-1 rounded-md border border-slate-200 bg-slate-50 px-1 py-1.5 sm:gap-0 sm:py-1">
              <div className="text-[11px] leading-tight sm:truncate sm:text-[10px] sm:leading-normal">{label}</div>
              <div className={`text-xs font-bold tabular-nums sm:text-sm ${tone}`}>{value}</div>
            </div>
          ))}
        </div>

        <p aria-live="polite" className="flex min-h-[4.2em] items-center sm:min-h-[2.8em] gap-1.5 text-[12px] leading-[1.4] text-slate-800 sm:gap-2 sm:text-[11px]">
          <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 sm:h-5 sm:w-5">
            <Brain className="h-2.5 w-2.5 text-white sm:h-3 sm:w-3" aria-hidden="true" />
          </span>
          {comment(strips, total - exact)}
        </p>
      </div>
    </Screen>
  )
}
