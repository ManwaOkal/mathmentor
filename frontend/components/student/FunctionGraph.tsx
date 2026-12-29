'use client'

import { useMemo } from 'react'
import { parseExpression } from '@/lib/mathExpression'
import type { LessonGraph } from '@/lib/lesson'
import { AMBER, CYAN, during, glow, line, PINK, rgba, spark, trace, VIOLET, WHITE, words, type Point } from '../landing/lessons/draw'
import { drawTouch, placeIn, steepness } from '../landing/lessons/graphDrawing'
import type { Draw } from '../landing/lessons/LiveCanvas'
import Exponents from './Exponents'
import PictureCard from './PictureCard'

const SAMPLES = 240
const COLORS = [CYAN, AMBER, VIOLET]
/** When the curves have been drawn, and how long a point takes to go along one, in seconds */
const DRAWN = 1.7
const LAP = 8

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

type Fn = (x: number) => number

/** The curve in pieces, lifting the pen where it is undefined or jumps. */
function pieces(fn: Fn, { from, to }: LessonGraph, tallest: number) {
  const found: Point[][] = []
  let previous: number | null = null
  for (let n = 0; n <= SAMPLES; n++) {
    const x = from + ((to - from) * n) / SAMPLES
    const y = fn(x)
    if (Number.isFinite(y)) {
      const jump = previous !== null && Math.abs(y - previous) > tallest && y * previous < 0
      if (previous === null || jump) found.push([])
      found[found.length - 1].push([x, y])
    }
    previous = Number.isFinite(y) ? y : null
  }
  return found
}

/** Works out everything about a graph that stays the same while it moves. Nothing if it cannot be drawn. */
function prepare(graph: LessonGraph) {
  const main = parseExpression(graph.fn)
  if (!main || !(graph.to > graph.from)) return null
  const curves = [{ fn: graph.fn, label: graph.label }, ...(graph.also ?? [])].flatMap(({ fn, label }) => {
    const parsed = parseExpression(fn)
    return parsed ? [{ fn: parsed, text: fn, label }] : []
  })
  const wide = graph.to - graph.from
  const xs = Array.from({ length: SAMPLES + 1 }, (_, n) => graph.from + (wide * n) / SAMPLES)
  const visible = curves.flatMap(({ fn }) => xs.map(fn).filter(Number.isFinite))
  if (visible.length < 2) return null
  const [low, high] = heightRange(visible)

  const [left, right] = graph.shade ?? [graph.from, graph.to]
  let strips: number[] = []
  let total: number | null = null
  if (graph.strips) {
    const width = (right - left) / graph.strips
    const heights = Array.from({ length: graph.strips }, (_, n) => main(left + width * (n + 1)))
    if (heights.every(Number.isFinite)) {
      strips = heights
      total = heights.reduce((sum, height) => sum + height * width, 0)
      // Areas above and below the axis that cancel out leave a rounding error, not a result
      const covered = heights.reduce((sum, height) => sum + Math.abs(height) * width, 0)
      if (Math.abs(total) < covered / 500) total = 0
    }
  }

  const small = wide / 4000
  const slope: Fn = (x) => (main(Math.min(graph.to, x + small)) - main(Math.max(graph.from, x - small))) / (Math.min(graph.to, x + small) - Math.max(graph.from, x - small))
  const slopes = xs.map((x) => Math.abs(slope(x))).filter(Number.isFinite).sort((a, b) => a - b)
  return {
    main, slope, low, high, left, right, strips, total,
    /** A slope that counts as steep in this graph */
    steep: slopes[Math.floor(slopes.length * 0.85)] || 0,
    curves: curves.map(({ fn, ...curve }) => ({ ...curve, pieces: pieces(fn, graph, high - low) })),
    xTicks: ticks(graph.from, graph.to),
    yTicks: ticks(low, high),
  }
}

/** Draws the graph the tutor is talking about: the curves, then what is under them, then a point that moves along. */
function drawing(graph: LessonGraph, ready: NonNullable<ReturnType<typeof prepare>>): Draw {
  const { main, slope, low, high, left, right, strips, steep, curves, xTicks, yTicks } = ready
  const moving = graph.move === 'slope'
  /** How steep a slope is for this graph, from about -1.4 to 1.4 */
  const lean = (value: number) => (steep ? (value / steep) * 3 : 0)

  return (ctx, w, h, t) => {
    const area = { left: 36, right: w - 16, top: moving ? 34 : 16, bottom: h - 26 }
    const place = placeIn(area, graph, [low, high])
    const tall = high - low
    // Values far off the picture are pinned just outside it, where they are clipped
    const at = (x: number, y: number) => place(x, Math.max(low - tall, Math.min(high + tall, y)))
    const zero = place(0, 0)[1]

    ctx.globalAlpha = during(t, 0, 0.4)
    for (const y of yTicks) {
      line(ctx, [area.left, place(0, y)[1]], [area.right, place(0, y)[1]], rgba(WHITE, 0.09))
      words(ctx, short(y), [area.left - 7, place(0, y)[1]], { size: 11, align: 'right', color: rgba(WHITE, 0.62) })
    }
    for (const x of xTicks) words(ctx, short(x), [place(x, 0)[0], area.bottom + 14], { size: 11, color: rgba(WHITE, 0.62) })
    line(ctx, [area.left, zero], [area.right, zero], rgba(WHITE, 0.45))
    const axis = graph.from <= 0 && graph.to >= 0 ? place(0, 0)[0] : area.left
    line(ctx, [axis, area.top], [axis, area.bottom], rgba(WHITE, 0.45))
    ctx.globalAlpha = 1

    const inside = (from: number, to: number, paint: () => void) => {
      ctx.save()
      ctx.beginPath()
      ctx.rect(from, area.top - 2, Math.max(0, to - from), area.bottom - area.top + 4)
      ctx.clip()
      paint()
      ctx.restore()
    }

    if (strips.length) {
      const width = (right - left) / strips.length
      inside(area.left, area.right, () =>
        strips.forEach((height, n) => {
          const start = DRAWN + (1.4 * n) / strips.length
          const top = zero + (at(0, height)[1] - zero) * during(t, start, start + 0.6)
          const [from, to] = [place(left + width * n, 0)[0], place(left + width * (n + 1), 0)[0]]
          ctx.fillStyle = rgba(VIOLET, 0.42)
          ctx.fillRect(from, Math.min(top, zero), to - from, Math.abs(top - zero))
          ctx.strokeStyle = rgba(VIOLET, strips.length > 20 ? 0.5 : 0.95)
          ctx.lineWidth = strips.length > 20 ? 0.5 : 1
          ctx.strokeRect(from, Math.min(top, zero), to - from, Math.abs(top - zero))
        })
      )
    } else if (graph.shade) {
      const [from, to] = [place(left, 0)[0], place(right, 0)[0]]
      const reached = from + (to - from) * during(t, DRAWN, DRAWN + 1.6)
      inside(from, reached, () => {
        for (const piece of curves[0].pieces) {
          const edge = piece.map(([x, y]) => at(x, y))
          trace(ctx, [[edge[0][0], zero], ...edge, [edge[edge.length - 1][0], zero]], true)
          ctx.fillStyle = rgba(CYAN, 0.28)
          ctx.fill()
        }
      })
      if (reached < to) line(ctx, [reached, area.top], [reached, area.bottom], rgba(WHITE, 0.5 * during(t, DRAWN, DRAWN + 0.2)))
    }

    inside(area.left - 4, area.left - 4 + (area.right - area.left + 8) * during(t, 0.2, DRAWN), () =>
      curves.forEach(({ pieces }, n) => {
        let color: string | CanvasGradient = COLORS[n]
        if (moving && n === 0) {
          color = ctx.createLinearGradient(area.left, 0, area.right, 0)
          for (let stop = 0; stop <= 40; stop++) {
            const value = slope(graph.from + ((graph.to - graph.from) * stop) / 40)
            color.addColorStop(stop / 40, rgba(steepness(Number.isFinite(value) ? lean(value) : 0)))
          }
        }
        for (const piece of pieces) {
          trace(ctx, piece.map(([x, y]) => at(x, y)))
          glow(ctx, color, 2.2)
        }
      })
    )

    if (!moving || t < DRAWN) return
    const part = (t - DRAWN) % LAP
    const x = graph.from + (graph.to - graph.from) * during(part, 0.2, LAP - 1)
    const [y, now] = [main(x), slope(x)]
    if (!Number.isFinite(y) || !Number.isFinite(now)) return
    const color = steepness(lean(now))
    ctx.globalAlpha = during(part, 0, 0.3) * (1 - during(part, LAP - 0.4, LAP))
    inside(area.left - 8, area.right + 8, () => {
      drawTouch(ctx, place, at(x, y), now, w * 0.12, color)
      spark(ctx, at(x, y), 3.4, color)
    })
    const flat = Math.abs(now) <= steep * 0.07
    words(ctx, flat ? 'Flat: slope 0' : now > 0 ? 'Going up: slope +' : 'Going down: slope −', [14, 18], { size: 13, align: 'left', color: rgba(flat ? AMBER : now > 0 ? CYAN : PINK), plain: true, bold: true })
  }
}

/** Draws a function the tutor is talking about. Draws nothing if it cannot. */
export default function FunctionGraph({ graph }: { graph: LessonGraph }) {
  const ready = useMemo(() => prepare(graph), [graph])
  const draw = useMemo(() => ready && drawing(graph, ready), [graph, ready])
  if (!ready || !draw) return null
  const { curves, total } = ready
  const named = curves.map(({ text, label }) => `y = ${text}${label ? ` (${label})` : ''}`).join(' and ')

  return (
    <PictureCard label={`Graph of ${named} from ${graph.from} to ${graph.to}`} draw={draw}>
      {curves.map(({ text, label }, n) => (
        <span key={n} className="inline-flex items-center gap-1.5">
          {curves.length > 1 && <span className="h-[3px] w-4 flex-shrink-0 rounded-full" style={{ background: rgba(COLORS[n]) }} aria-hidden="true" />}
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
        <span className="ml-auto font-semibold tabular-nums text-white">
          {graph.strips} {graph.strips === 1 ? 'strip' : 'strips'} ≈ {short(total)}
        </span>
      )}
    </PictureCard>
  )
}
