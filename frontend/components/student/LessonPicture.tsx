'use client'

import { useMemo } from 'react'
import type { LessonDiagram, LessonExtras } from '@/lib/lesson'
import { parseExpression } from '@/lib/mathExpression'
import { AMBER, camera, CYAN, during, glow, line, rgba, spark, TAU, trace, VIOLET, WHITE, words, type Point } from '../landing/lessons/draw'
import type { Draw } from '../landing/lessons/LiveCanvas'
import { around, drawAxis, drawCurve, drawDisks, drawSurface, LENGTH, TILT } from '../landing/lessons/solidDrawing'
import Exponents from './Exponents'
import FunctionGraph, { short, ticks } from './FunctionGraph'
import PictureCard, { nightCard } from './PictureCard'

/** The pictures MathMentor can draw to go with a reply. They move, like the ones in the demos on the home page. */

export const hasPicture = (extras?: LessonExtras) => Boolean(extras?.graph || extras?.diagram)

export default function LessonPicture({ extras }: { extras?: LessonExtras }) {
  return (
    <div className="space-y-3">
      {extras?.graph && <FunctionGraph graph={extras.graph} />}
      {extras?.diagram && <Diagram diagram={extras.diagram} />}
    </div>
  )
}

type Of<Type> = Extract<LessonDiagram, { type: Type }>

function Diagram({ diagram }: { diagram: LessonDiagram }) {
  switch (diagram.type) {
    case 'flow':
      return <Flow diagram={diagram} />
    case 'bars':
      return <Bars diagram={diagram} />
    case 'line':
      return <NumberLine diagram={diagram} />
    case 'shape':
      return <Shape diagram={diagram} />
    case 'solid':
      return <SpunSolid diagram={diagram} />
    default:
      return null // A kind of picture that this version of the page does not know
  }
}

/** Powers as they are written by hand, for words on a canvas. */
const raised = (text: string) => text.replace(/\^(\d+)/g, (_, digits: string) => Array.from(digits, (digit) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)]).join(''))

/** Steps from top to bottom, arriving one after another. */
function Flow({ diagram: { boxes } }: { diagram: Of<'flow'> }) {
  const wait = (n: number) => ({ animationDelay: `${n * 650}ms` })
  return (
    <ol className={`${nightCard} flex list-none flex-col p-4`}>
      {boxes.map((box, n) => (
        <li key={n} className="flex flex-col items-center">
          {n > 0 && (
            <svg viewBox="0 0 16 26" className="demo-rise h-[26px] w-4" style={wait(n - 0.5)} aria-hidden="true">
              <path d="M8 2V22M3 16.5L8 22.5L13 16.5" fill="none" stroke={rgba(AMBER)} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          <span
            className="demo-rise w-full rounded-xl border border-cyan-400/70 bg-cyan-400/10 px-4 py-2.5 text-center text-[15px] font-medium leading-snug shadow-[0_0_18px_rgba(34,211,238,0.22)]"
            style={wait(n)}
          >
            <Exponents text={box} />
          </span>
        </li>
      ))}
    </ol>
  )
}

function Bars({ diagram: { labels, values, title } }: { diagram: Of<'bars'> }) {
  const highest = Math.max(...values)
  return (
    <figure className={`${nightCard} px-3.5 pb-3 pt-3`} role="img" aria-label={`Bar chart${title ? ` of ${title}` : ''}: ${labels.map((label, n) => `${label} ${short(values[n])}`).join(', ')}`}>
      {title && <figcaption className="mb-2 text-[13px] font-semibold text-slate-100">{title}</figcaption>}
      <div className="flex h-40 items-end gap-1.5 border-b border-white/40 px-1">
        {values.map((value, n) => (
          <div key={n} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <span className="demo-rise mb-0.5 text-[11px] tabular-nums text-slate-200" style={{ animationDelay: `${n * 120 + 500}ms` }}>{short(value)}</span>
            <span
              className="chat-grow w-full max-w-[3.5rem] rounded-t bg-gradient-to-t from-violet-500 to-cyan-400 shadow-[0_0_14px_rgba(34,211,238,0.35)]"
              style={{ height: `${(value / highest) * 84}%`, animationDelay: `${n * 120}ms` }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 px-1 pt-1.5">
        {labels.map((label, n) => (
          <span key={n} className="min-w-0 flex-1 break-words text-center text-[12px] leading-tight text-slate-200">
            <Exponents text={label} />
          </span>
        ))}
      </div>
    </figure>
  )
}

function NumberLine({ diagram }: { diagram: Of<'line'> }) {
  const { from, to, marks = [], shade } = diagram
  const { draw, tall } = useMemo(() => {
    // Laid out on a picture 300 wide, then scaled to fit
    const toX = (value: number) => 20 + ((value - from) / (to - from)) * 260
    const ends: number[] = []
    const placed = [...marks]
      .sort((a, b) => a.at - b.at)
      .map(({ at, label }) => {
        const text = raised(label ?? short(at))
        const half = text.length * 3.1 + 4
        const x = Math.max(half, Math.min(300 - half, toX(at)))
        // Labels that would touch the one before them move up a row
        const free = ends.findIndex((end) => end < x - half)
        const row = free < 0 ? ends.length : free
        ends[row] = x + half
        return { at, text, x, row }
      })
    const base = 34 + ends.length * 15
    const draw: Draw = (ctx, w, _, t) => {
      ctx.scale(w / 300, w / 300)
      ctx.globalAlpha = during(t, 0, 0.4)
      trace(ctx, [[7, base], [293, base]])
      glow(ctx, '148,163,184', 1.4)
      for (const [tip, back] of [[5, 11], [295, 289]]) {
        trace(ctx, [[back, base - 4], [tip, base], [back, base + 4]])
        ctx.strokeStyle = rgba(WHITE, 0.7)
        ctx.lineWidth = 1.3
        ctx.stroke()
      }
      for (const value of ticks(from, to)) {
        line(ctx, [toX(value), base - 4], [toX(value), base + 4], rgba(WHITE, 0.6), 1.1)
        words(ctx, short(value), [toX(value), base + 15], { size: 10, color: rgba(WHITE, 0.7) })
      }
      ctx.globalAlpha = 1
      if (shade) {
        trace(ctx, [[toX(shade[0]), base], [toX(shade[0] + (shade[1] - shade[0]) * during(t, 0.4, 1.8)), base]])
        if (t > 0.4) glow(ctx, VIOLET, 4)
      }
      placed.forEach(({ at, text, x, row }, n) => {
        const start = 0.6 + n * 0.5
        if (t < start) return
        const along = during(t, start, start + 1)
        const spot: Point = [toX(from) + (toX(at) - toX(from)) * along, base]
        spark(ctx, spot, 3.4 + Math.sin(t * 3 + n) * 0.4, CYAN)
        ctx.globalAlpha = during(t, start + 0.8, start + 1.2)
        if (row) line(ctx, [toX(at), base - 9], [toX(at), base - 10 - row * 15], rgba(CYAN, 0.4), 0.8)
        words(ctx, text, [x, base - 15 - row * 15], { size: 11, color: rgba(CYAN), plain: true, bold: true })
        ctx.globalAlpha = 1
      })
    }
    return { draw, tall: base + 30 }
  }, [from, to, marks, shade])

  const described = [...marks.map(({ at, label }) => `${label ?? 'a point'} at ${short(at)}`), ...(shade ? [`shaded from ${short(shade[0])} to ${short(shade[1])}`] : [])]
  return <PictureCard label={`Number line from ${short(from)} to ${short(to)}: ${described.join(', ')}`} draw={draw} ratio={300 / tall} />
}

/** A triangle, rectangle, circle or other figure, drawn to scale one side at a time. */
function Shape({ diagram }: { diagram: Of<'shape'> }) {
  const { points, sides = [], right_angle, circle } = diagram
  const { draw, ratio } = useMemo(() => {
    const corners = Object.values(points)
    const center = circle && points[circle.center]
    const reach: Point[] = circle && center ? [[center[0] - circle.radius, center[1] - circle.radius], [center[0] + circle.radius, center[1] + circle.radius]] : []
    const xs = [...corners, ...reach].map(([x]) => x)
    const ys = [...corners, ...reach].map(([, y]) => y)
    const [left, bottom] = [Math.min(...xs), Math.min(...ys)]
    const [wide, tall] = [Math.max(...xs) - left || 1e-9, Math.max(...ys) - bottom || 1e-9]
    const started = circle ? 1.2 : 0.3
    const finished = started + sides.length * 0.55

    const draw: Draw = (ctx, w, h, t) => {
      const scale = Math.min((w - 96) / wide, (h - 72) / tall)
      const at = ([x, y]: Point): Point => [w / 2 + (x - left - wide / 2) * scale, h / 2 - (y - bottom - tall / 2) * scale]
      const [mx, my] = at([corners.reduce((sum, [x]) => sum + x, 0) / corners.length, corners.reduce((sum, [, y]) => sum + y, 0) / corners.length])
      /** Moves a name off the lines, away from the middle of the figure */
      const outside = ([x, y]: Point, far: number, [dx, dy]: Point = [x - mx, y - my]): Point => {
        const long = Math.hypot(dx, dy)
        return long < 1 ? [x, y - far] : [x + (dx / long) * far, y + (dy / long) * far]
      }

      if (circle && center) {
        const [cx, cy] = at(center)
        const swept = TAU * during(t, 0.2, 1.4)
        ctx.beginPath()
        ctx.arc(cx, cy, circle.radius * scale, -swept, 0)
        ctx.fillStyle = rgba(VIOLET, 0.14 * during(t, 1.2, 1.8))
        ctx.fill()
        glow(ctx, VIOLET, 2.2)
      }

      sides.forEach(({ ends: [a, b], label }, n) => {
        const start = started + n * 0.55
        const drawn = during(t, start, start + 0.6)
        if (!drawn) return
        const [from, to] = [at(points[a]), at(points[b])]
        trace(ctx, [from, [from[0] + (to[0] - from[0]) * drawn, from[1] + (to[1] - from[1]) * drawn]])
        glow(ctx, CYAN, 2.2)
        if (!label) return
        const half: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
        // Straight out from the side, on the side away from the middle
        const across: Point = [from[1] - to[1], to[0] - from[0]]
        const away = across[0] * (half[0] - mx) + across[1] * (half[1] - my) >= 0 ? 1 : -1
        const far = 13 + label.length * 3.4 * Math.abs(across[0] / (Math.hypot(...across) || 1))
        ctx.globalAlpha = during(t, start + 0.4, start + 0.8)
        words(ctx, raised(label), outside(half, far, [across[0] * away, across[1] * away]), { size: 15, color: rgba(AMBER) })
        ctx.globalAlpha = 1
      })

      const corner = right_angle && points[right_angle]
      if (corner) {
        const [x, y] = at(corner)
        const ways = sides.filter(({ ends }) => ends.includes(right_angle)).map(({ ends }) => {
          const other = at(points[ends[0] === right_angle ? ends[1] : ends[0]])
          const long = Math.hypot(other[0] - x, other[1] - y)
          return [((other[0] - x) / long) * 13, ((other[1] - y) / long) * 13]
        })
        // Only where the two sides really are square to each other
        if (ways.length === 2 && Math.abs(ways[0][0] * ways[1][0] + ways[0][1] * ways[1][1]) < 4) {
          const [[ax, ay], [bx, by]] = ways
          trace(ctx, [[x + ax, y + ay], [x + ax + bx, y + ay + by], [x + bx, y + by]])
          ctx.strokeStyle = rgba(WHITE, 0.9 * during(t, finished, finished + 0.5))
          ctx.lineWidth = 1.4
          ctx.stroke()
        }
      }

      ctx.globalAlpha = during(t, 0, 0.4)
      for (const [name, point] of Object.entries(points)) {
        spark(ctx, at(point), 2.4, CYAN)
        words(ctx, name, outside(at(point), 17), { size: 15, color: rgba(WHITE), bold: true })
      }
    }
    return { draw, ratio: Math.min(2, Math.max(1.15, (wide / tall) * 0.9)) }
  }, [points, sides, right_angle, circle])

  const described = [
    ...(circle ? [`circle with center ${circle.center} and radius ${short(circle.radius)}`] : []),
    ...sides.map(({ ends, label }) => `line ${ends.join('')}${label ? ` labelled ${label}` : ''}`),
  ]
  return <PictureCard label={`Diagram: ${described.join(', ')}`} draw={draw} ratio={ratio} />
}

/** A curve that spins around the x-axis into a solid, or the disks that fill it. */
function SpunSolid({ diagram: { fn, from, to, disks, show_total } }: { diagram: Of<'solid'> }) {
  const ready = useMemo(() => {
    const height = parseExpression(fn)
    if (!height) return null
    const real = (x: number) => (Number.isFinite(height(x)) ? Math.abs(height(x)) : 0)
    const widest = Math.max(...Array.from({ length: 81 }, (_, n) => real(from + ((to - from) * n) / 80)))
    if (!widest) return null
    // In proportion if it fits, and otherwise stretched or squeezed until it does
    const scale = Math.max(0.6 / widest, Math.min(2 / widest, LENGTH / (to - from)))
    const radius = (u: number) => real(from + ((to - from) * u) / LENGTH) * scale
    const thick = (to - from) / (disks ?? 1)
    const total = Array.from({ length: disks ?? 0 }, (_, n) => Math.PI * real(from + thick * (n + 1)) ** 2 * thick).reduce((sum, disk) => sum + disk, 0)

    const draw: Draw = (ctx, w, h, t) => {
      ctx.globalAlpha = during(t, 0, 0.4)
      const look = camera([w / 2, h * 0.52], Math.min(w / 6.6, h / 4.8), -0.62 + Math.sin(t * 0.4) * 0.2, TILT)
      drawAxis(ctx, look, -0.8, LENGTH + 1.1)
      if (disks) drawDisks(ctx, look, radius, disks, t * 2.4)
      else {
        // Draws the curve, spins it, and rests before starting again
        const swept = TAU * during(t % 9, 1, 4.2)
        if (swept > 0.01) drawSurface(ctx, look, radius, swept)
        drawCurve(ctx, look, radius, swept >= TAU ? 0 : swept)
      }
      for (const [u, value] of [[-0.8, from], [LENGTH + 1.1, to]]) {
        const [x, y] = look(around(u, 0, 0)).at
        words(ctx, `x = ${short(value)}`, [x + (value === to ? 8 : -8), y + 13], { size: 11, color: rgba(WHITE, 0.8) })
      }
    }
    return { draw, total }
  }, [fn, from, to, disks])
  if (!ready) return null

  return (
    <PictureCard label={`The curve y = ${fn}, from ${from} to ${to}, spun around the x-axis into a solid${disks ? ` made of ${disks} disks` : ''}`} draw={ready.draw} ratio={1.5}>
      <span className="text-[1.12em]" style={{ fontFamily: 'KaTeX_Main, Georgia, serif' }}>
        <i>y</i> = <Exponents text={fn.replace(/\s*\*\s*/g, ' ')} />
      </span>
      {disks && (
        <span className="ml-auto font-semibold tabular-nums text-white">
          {disks} {disks === 1 ? 'disk' : 'disks'}{show_total && ` ≈ ${short(ready.total)}`}
        </span>
      )}
    </PictureCard>
  )
}
