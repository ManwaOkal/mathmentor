'use client'

import { useId, useMemo } from 'react'
import { parseExpression } from '@/lib/mathExpression'
import type { LessonGraph } from '@/lib/lesson'
import Exponents from './Exponents'

const WIDTH = 300
const HEIGHT = 190
const LEFT = 34
const RIGHT = 292
const TOP = 8
const BOTTOM = 168
const SAMPLES = 240
const COLORS = ['#1d4ed8', '#c2410c', '#15803d']

/** Round numbers that divide a range into about five parts. */
export function ticks(min: number, max: number) {
  const rough = (max - min) / 5
  const size = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * size).find((n) => n >= rough) ?? rough
  const found: number[] = []
  for (let n = Math.ceil(min / step); n * step <= max + step * 1e-6; n++) found.push(Number((n * step).toPrecision(10)))
  return found
}

/** The heights to show. Always includes the x-axis, and ignores spikes such as those in tan(x). */
function heightRange(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (portion: number) => sorted[Math.round(portion * (sorted.length - 1))]
  let low = sorted[0]
  let high = sorted[sorted.length - 1]
  const typical = at(0.9) - at(0.1)
  if (typical > 0 && high - low > 12 * typical) {
    low = at(0.1) - typical / 2
    high = at(0.9) + typical / 2
  }
  low = Math.min(low, 0)
  high = Math.max(high, 0)
  if (high === low) high = low + 1
  const room = (high - low) * 0.06
  return [low < 0 ? low - room : low, high > 0 ? high + room : high]
}

export const short = (value: number) => Number(value.toPrecision(3)).toString().replace('-', '−')

/** Draws a function the tutor is talking about. Draws nothing if it cannot. */
export default function FunctionGraph({ graph }: { graph: LessonGraph }) {
  const clipId = useId()
  const drawing = useMemo(() => {
    const fn = parseExpression(graph.fn)
    if (!fn || !(graph.to > graph.from)) return null

    const others = (graph.also ?? []).flatMap(({ fn, label }) => {
      const parsed = parseExpression(fn)
      return parsed ? [{ fn: parsed, text: fn, label }] : []
    })
    const all = [{ fn, text: graph.fn, label: graph.label }, ...others].map((one) => ({
      ...one,
      points: Array.from({ length: SAMPLES + 1 }, (_, n) => {
        const x = graph.from + ((graph.to - graph.from) * n) / SAMPLES
        return [x, one.fn(x)] as const
      }),
    }))
    const visible = all.flatMap(({ points }) => points.map(([, y]) => y).filter(Number.isFinite))
    if (visible.length < 2) return null
    const [low, high] = heightRange(visible)

    const toX = (x: number) => LEFT + ((x - graph.from) / (graph.to - graph.from)) * (RIGHT - LEFT)
    // Values far off the screen are pinned just outside it, where they are clipped
    const toY = (y: number) => {
      const bounded = Math.max(low - (high - low), Math.min(high + (high - low), y))
      return BOTTOM - ((bounded - low) / (high - low)) * (BOTTOM - TOP)
    }

    // Lift the pen where the function is undefined or jumps
    const curves = all.map(({ points, text, label }) => {
      let path = ''
      let previous: number | null = null
      for (const [x, y] of points) {
        if (!Number.isFinite(y)) {
          previous = null
          continue
        }
        const jump = previous !== null && Math.abs(y - previous) > (high - low) && y * previous < 0
        path += `${previous === null || jump ? 'M' : 'L'}${toX(x).toFixed(1)} ${toY(y).toFixed(1)}`
        previous = y
      }
      return { path, text, label }
    })

    const [left, right] = graph.shade ?? [graph.from, graph.to]
    let strips: { x: number; width: number; y: number; height: number }[] = []
    let total: number | null = null
    let area = ''
    if (graph.strips) {
      const width = (right - left) / graph.strips
      const heights = Array.from({ length: graph.strips }, (_, n) => fn(left + width * (n + 1)))
      if (heights.every(Number.isFinite)) {
        total = heights.reduce((sum, height) => sum + height * width, 0)
        // Areas above and below the axis that cancel out leave a rounding error, not a result
        const covered = heights.reduce((sum, height) => sum + Math.abs(height) * width, 0)
        if (Math.abs(total) < covered / 500) total = 0
        strips = heights.map((height, n) => ({
          x: toX(left + width * n),
          width: toX(left + width) - toX(left),
          y: Math.min(toY(height), toY(0)),
          height: Math.abs(toY(height) - toY(0)),
        }))
      }
    } else if (graph.shade) {
      const edge = Array.from({ length: 121 }, (_, n) => left + ((right - left) * n) / 120).filter((x) => Number.isFinite(fn(x)))
      if (edge.length > 1) {
        area = `M${toX(edge[0])} ${toY(0)}${edge.map((x) => `L${toX(x).toFixed(1)} ${toY(fn(x)).toFixed(1)}`).join('')}L${toX(edge[edge.length - 1])} ${toY(0)}Z`
      }
    }
    return { curves, strips, total, area, toX, toY, xTicks: ticks(graph.from, graph.to), yTicks: ticks(low, high) }
  }, [graph])

  if (!drawing) return null
  const { curves, strips, total, area, toX, toY, xTicks, yTicks } = drawing
  const axisX = graph.from <= 0 && graph.to >= 0 ? toX(0) : LEFT

  return (
    <figure className="demo-rise m-0">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label={`Graph of ${curves.map(({ text, label }) => `y = ${text}${label ? ` (${label})` : ''}`).join(' and ')} from ${graph.from} to ${graph.to}`}>
        <clipPath id={clipId}>
          <rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} />
        </clipPath>
        {yTicks.map((y) => (
          <g key={y}>
            <line x1={LEFT} x2={RIGHT} y1={toY(y)} y2={toY(y)} stroke="#e2e8f0" strokeWidth="0.8" />
            <text x={LEFT - 5} y={toY(y) + 3} fontSize="9" textAnchor="end" fill="#64748b">{short(y)}</text>
          </g>
        ))}
        {xTicks.map((x) => (
          <text key={x} x={toX(x)} y={BOTTOM + 13} fontSize="9" textAnchor="middle" fill="#64748b">{short(x)}</text>
        ))}
        <g clipPath={`url(#${clipId})`}>
          {area && <path d={area} fill="#93c5fd" fillOpacity="0.75" />}
          {strips.map((strip, n) => (
            <rect key={n} {...strip} fill="#bfdbfe" stroke="#60a5fa" strokeWidth={strips.length > 20 ? 0.4 : 0.9} />
          ))}
          {curves.map(({ path }, n) => (
            <path key={n} d={path} fill="none" stroke={COLORS[n]} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </g>
        <path d={`M${axisX} ${TOP}V${BOTTOM}M${LEFT} ${toY(0)}H${RIGHT}`} stroke="#64748b" strokeWidth="1.1" />
      </svg>
      <figcaption className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[13px] text-slate-700">
        {curves.map(({ text, label }, n) => (
          <span key={n} className="inline-flex items-center gap-1.5">
            {(curves.length > 1 || label) && <span className="h-[3px] w-4 flex-shrink-0 rounded-full" style={{ background: COLORS[n] }} aria-hidden="true" />}
            {label ? (
              <Exponents text={label} />
            ) : (
              <span className="text-[1.12em]" style={{ fontFamily: 'KaTeX_Main, Georgia, serif' }}>
                <i>y</i> = <Exponents text={text.replace(/\s*\*\s*/g, ' ')} />
              </span>
            )}
          </span>
        ))}
        {graph.show_total && total !== null && (
          <span className="ml-auto font-semibold tabular-nums text-slate-900">
            {graph.strips} {graph.strips === 1 ? 'strip' : 'strips'} ≈ {short(total)}
          </span>
        )}
      </figcaption>
    </figure>
  )
}
