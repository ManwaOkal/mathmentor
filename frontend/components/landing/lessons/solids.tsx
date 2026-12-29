'use client'

import { useMemo, useRef, useState } from 'react'
import { Integral, Maths, Sup, V } from '../demoUi'
import { AMBER, camera, during, ease, glow, GREEN, GREY, heightAt, heightsOf, line, pointOn, rgba, TAU, trace, WHITE, words, type Point } from './draw'
import ExplorerScreen, { Slider } from './ExplorerScreen'
import { HELLO, type Lesson } from './lesson'
import LiveCanvas from './LiveCanvas'
import { addDisks, around, drawAxis, drawCurve, drawDisk, drawDisks, drawSurface, LENGTH, TILT, type Radius } from './solidDrawing'

/** Solids of revolution: spin a curve around the x-axis and add up thin disks to find the volume. */

type ShapeName = 'vase' | 'cone' | 'ball'
type View = { mode: 'spin' | 'disks' | 'disk' | 'whole' | 'ask'; shape?: ShapeName; disks?: number }

const SHAPES: Record<ShapeName, { radius: Radius; exact: string }> = {
  vase: { radius: Math.sqrt, exact: '8π' },
  cone: { radius: (x) => x / 2, exact: '16π/3' },
  ball: { radius: (x) => Math.sqrt(Math.max(0, 4 - (x - 2) ** 2)), exact: '32π/3' },
}

/** Thin enough that nobody could tell it from the integral */
const wholeVolume = (radius: Radius) => addDisks(radius, 1000, 0.5)

/* ---------- Drawing ---------- */

function Picture({ view: { mode, shape = 'vase', disks = 8 }, solved }: { view: View; solved: boolean }) {
  const scene = useRef({ key: '', t: 0, green: 0 })
  const { radius } = SHAPES[shape]
  return (
    <LiveCanvas
      draw={(ctx, w, h, _, dt) => {
        const now = scene.current
        const key = mode + shape
        if (now.key !== key) Object.assign(now, { key, t: 0 })
        const still = dt > 1
        now.t += dt
        const t = now.t
        now.green = ease(now.green, mode === 'ask' && solved ? 1 : 0, dt, 4)
        ctx.globalAlpha = during(t, 0, 0.4)
        const turn = -0.62 + Math.sin((still ? 0 : t) * 0.4) * 0.2
        const scale = Math.min(w / 6.2, h / 4.9)
        const look = camera([w * 0.47, h * 0.54], scale, turn, TILT)
        drawAxis(ctx, look, -0.8, LENGTH + 1.2)

        if (mode === 'spin') {
          // Draws the curve, spins it, and rests before starting again
          const part = still ? 5 : t % 8
          const swept = TAU * during(part, 1, 4)
          if (swept > 0.01) drawSurface(ctx, look, radius, swept)
          drawCurve(ctx, look, radius, swept >= TAU ? 0 : swept)
          if (shape === 'vase') words(ctx, 'y = √x', [w * 0.19, h * 0.24], { size: 12, color: rgba(AMBER, 1 - during(part, 3, 4) * 0.4) })
        } else if (mode === 'disks') {
          drawDisks(ctx, look, radius, disks, still ? LENGTH + 1 : t * 3)
        } else if (mode === 'disk') {
          const at = still ? 2.4 : 2 + Math.sin(t * 0.8) * 1.6
          drawSurface(ctx, look, radius, TAU, 0.17)
          drawDisk(ctx, look, at, at + 0.22, radius(at), { hue: 42 })
          const [center, edge] = [look(around(at + 0.22, 0, 0)).at, look(around(at + 0.22, radius(at), 0)).at]
          line(ctx, center, edge, rgba(WHITE), 1.6)
          words(ctx, '√x', [center[0] + Math.abs(Math.sin(turn)) * radius(at) * scale + 7, (center[1] + edge[1]) / 2], { size: 12, align: 'left', color: rgba(WHITE) })
        } else {
          drawSurface(ctx, look, radius, TAU, 1, now.green > 0.5 ? 150 : undefined)
          drawCurve(ctx, look, radius)
          if (mode === 'ask' && !solved) words(ctx, 'V = ?', [w * 0.17, h * 0.24], { size: 13, color: rgba(AMBER, still ? 1 : 0.75 + Math.sin(t * 3) * 0.25) })
          if (now.green > 0.5) words(ctx, '8π', [w * 0.17, h * 0.24], { size: 15, color: rgba(GREEN) })
        }
      }}
    />
  )
}

/* ---------- Something to play with ---------- */

const OPTIONS = [
  { id: 'vase', label: 'Vase' },
  { id: 'cone', label: 'Cone' },
  { id: 'ball', label: 'Ball' },
  { id: 'yours', label: 'Draw' },
]
const MOST_DISKS = 40
/** Where the line to spin around is while drawing, as a part of the height */
const AXIS = 0.86

function comment(kind: string, ready: boolean, disks: number) {
  if (!ready) return 'Draw a curve above the dashed line, from left to right. I’ll spin it into a solid and find its volume.'
  if (!disks) {
    if (kind === 'vase') return 'y = √x, spun around the x-axis. Slide to cut it into disks, or drag it to look around.'
    if (kind === 'cone') return 'A straight line, y = x/2, spins into a cone. Its volume matches the formula ⅓πr²h.'
    if (kind === 'ball') return 'Half a circle spins into a ball of radius 2. Its volume matches the formula 4/3 πr³.'
    return 'You made that! Drag it to look around, or slide to cut it into disks.'
  }
  if (disks < 8) return 'You can see the steps. Each disk is π × radius² × thickness, and together they are only roughly right.'
  if (disks < 25) return 'Thinner disks fit the curve better, so their total gets closer to the exact volume.'
  return 'So thin that the steps almost disappear. An integral is what you get when they do.'
}

function Explorer({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState('vase')
  const [disks, setDisks] = useState(0)
  const [yours, setYours] = useState<{ radius: Radius } | null>(null)
  const stroke = useRef<Point[] | null>(null)
  const drag = useRef<Point | null>(null)
  const shown = useRef({ turn: -0.62, tilt: TILT, swept: 0 })
  const radius = kind === 'yours' ? yours?.radius : SHAPES[kind as ShapeName].radius
  const exact = kind === 'yours' ? null : SHAPES[kind as ShapeName].exact
  const total = useMemo(() => radius && wholeVolume(radius), [radius])

  const choose = (next: string) => {
    setKind(next)
    setDisks(0)
    setYours(null)
    shown.current = { turn: -0.62, tilt: TILT, swept: 0 }
  }

  const finish = (event: React.PointerEvent<HTMLCanvasElement>) => {
    drag.current = null
    if (!stroke.current) return
    const { clientHeight: h } = event.currentTarget
    const drawn = heightsOf(stroke.current)
    stroke.current = null
    if (!drawn) return
    // Measured from the dashed line. Anything below it still needs some width to spin.
    const radii = drawn.map((y) => Math.max(0.06, ((h * AXIS - y) / (h * AXIS)) * 2.3))
    setYours({ radius: (x) => heightAt(radii, x / LENGTH) })
    shown.current.swept = 0
  }

  return (
    <ExplorerScreen
      label="Curves that spin into solids: cut one into disks, or draw a curve of your own to spin"
      onClose={onClose}
      options={OPTIONS}
      chosen={kind}
      onChoose={choose}
      results={[
        ['Disks', disks ? String(disks) : '–'],
        ['Disks add up to', disks && radius ? addDisks(radius, disks).toFixed(2) : '–'],
        ['Exact volume', total ? (exact ? `${exact} ≈ ${total.toFixed(1)}` : total.toFixed(2)) : '–'],
      ]}
      comment={comment(kind, !!radius, disks)}
    >
      <div className="demo-night relative min-h-0 flex-1 overflow-hidden rounded-lg">
        <LiveCanvas
          className={`touch-none ${radius ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            const at = pointOn(event.currentTarget, event)
            if (radius) drag.current = at
            else stroke.current = [at]
          }}
          onPointerMove={(event) => {
            const at = pointOn(event.currentTarget, event)
            stroke.current?.push(at)
            if (!drag.current) return
            shown.current.turn += (at[0] - drag.current[0]) * 0.011
            shown.current.tilt = Math.min(1.3, Math.max(-1.3, shown.current.tilt + (at[1] - drag.current[1]) * 0.009))
            drag.current = at
          }}
          onPointerUp={finish}
          onPointerCancel={() => {
            stroke.current = null
            drag.current = null
          }}
          draw={(ctx, w, h, _, dt) => {
            if (!radius) {
              line(ctx, [w * 0.06, h * AXIS], [w * 0.94, h * AXIS], rgba(WHITE, 0.4), 1.2, [5, 5])
              if (stroke.current && stroke.current.length > 1) {
                trace(ctx, stroke.current)
                glow(ctx, AMBER, 2.2)
              } else words(ctx, 'Draw a curve here, from left to right', [w / 2, h * 0.42], { size: 12, color: rgba(WHITE, 0.8), plain: true })
              return
            }
            const now = shown.current
            now.swept = Math.min(TAU, now.swept + dt * 4.2)
            const look = camera([w / 2, h * 0.5], Math.min(w / 6.4, h / 4.9), now.turn, now.tilt)
            drawAxis(ctx, look, -0.9, LENGTH + 1.2)
            if (disks) drawDisks(ctx, look, radius, disks)
            else {
              drawSurface(ctx, look, radius, now.swept)
              drawCurve(ctx, look, radius, now.swept >= TAU ? 0 : now.swept)
            }
            words(ctx, 'Drag to turn', [10, h - 11], { size: 10, align: 'left', color: rgba(GREY, 0.9), plain: true })
          }}
        />
      </div>
      <Slider name={disks ? `${disks} ${disks === 1 ? 'disk' : 'disks'}` : 'Smooth'} aria-label="Number of disks" min={0} max={MOST_DISKS} value={disks} disabled={!radius} onChange={(event) => setDisks(Number(event.target.value))} />
    </ExplorerScreen>
  )
}

/* ---------- The lesson ---------- */

const x = <V>x</V>
const ROOT = <>√<span className="border-t border-current pl-[0.05em]">{x}</span></>
const vase = (disks: number): View => ({ mode: 'disks', disks })

export const SOLIDS_LESSON: Lesson<View> = {
  title: 'Spin a Curve, Get a Solid',
  about: 'MathMentor shows a student how to find the volume of a vase by adding up thin disks',
  plan: ['Spin the curve', 'Slice it into disks', 'Measure one disk', 'Add them all up'],
  lines: [
    {
      from: 'tutor',
      parts: [HELLO, 'Watch the curve', <Maths key="y"><V>y</V> = {ROOT}</Maths>, 'turn around the x-axis. Every point on it goes around in a circle, and together the circles make a vase.'],
      view: { mode: 'spin' },
      pause: 2600,
    },
    { from: 'student', text: 'How can I find its volume when the sides are curved?' },
    {
      from: 'tutor',
      parts: ['Swap it for a shape you can measure: a stack of flat disks. With 4 disks you can see big steps. Now watch the steps shrink as the disks get thinner.'],
      view: vase(4),
      then: [{ view: vase(8), hold: 1900 }, { view: vase(16), hold: 1900 }, { view: vase(40), hold: 2200 }],
    },
    { from: 'student', text: 'It’s almost smooth now! But every disk is a different size.' },
    {
      from: 'tutor',
      parts: ['Right, and the curve tells you each size. Watch the yellow disk: its radius is the height of the curve,', <Maths key="r">{ROOT}.</Maths>, 'So the area of its face is', <Maths key="a">π({ROOT})<Sup>2</Sup> = π{x}.</Maths>, 'Further right, the disks get bigger.'],
      view: { mode: 'disk' },
      pause: 2400,
    },
    { from: 'student', text: 'So it’s π at x = 1, and 4π at x = 4. Do I add them all?' },
    {
      from: 'tutor',
      parts: ['Yes, every disk from x = 0 to x = 4. Adding up endless thin disks is exactly what an integral does:', <Maths key="i"><V>V</V> = <Integral from="0" to="4" /> π{x} d{x}.</Maths>],
      view: { mode: 'whole' },
      pause: 1500,
    },
    { from: 'tutor', parts: ['Now you try. Integrating', <Maths key="q">{x}</Maths>, 'gives', <Maths key="h">{x}<Sup>2</Sup>/2.</Maths>, 'What is the volume of the vase?'], view: { mode: 'ask' } },
  ],
  answers: [
    { text: '16π', feedback: 'So close! 4² is 16, but it’s x²/2, so take half of that.' },
    { text: '4π', feedback: 'That’s the face of the last disk on its own. The vase is all of the disks added up.' },
    { text: '8π', feedback: 'Yes! π × 4²/2 = 8π, which is about 25. The disks were getting closer and closer to that.', correct: true },
    { text: 'I’m stuck', feedback: 'No problem. Leave π for the end and put x = 4 into x²/2. What do you get?' },
  ],
  followUps: [
    {
      ask: 'Why did the disks add up to more than 25?',
      reply: ['Each disk is as wide as the curve at its right edge, so it sticks out a little on the left. Thinner disks stick out less, so the total comes down toward 25.'],
      view: { mode: 'disks', disks: 8 },
    },
    {
      ask: 'What if I spin a straight line?',
      reply: ['Each disk is wider than the last by the same amount, so the sides are straight. It’s a cone! With y = x/2 the integral gives 16π/3, the same as the formula ⅓πr²h.'],
      view: { mode: 'spin', shape: 'cone' },
    },
    {
      ask: 'Can I make a ball?',
      reply: ['Yes, spin half a circle. The disks grow until the middle, then shrink again. With a radius of 2 they add up to 32π/3, the same as the formula 4/3 πr³.'],
      view: { mode: 'spin', shape: 'ball' },
    },
  ],
  Picture,
  caption: ({ mode, shape = 'vase', disks = 8 }, solved) => {
    if (mode === 'disks') return [`${disks} disks`, `V ≈ ${addDisks(SHAPES[shape].radius, disks).toFixed(1)}`]
    const captions: Record<Exclude<View['mode'], 'disks'>, [React.ReactNode, React.ReactNode]> = {
      spin: [{ vase: 'Spin y = √x', cone: 'Spin y = x/2', ball: 'Spin half a circle' }[shape], { vase: 'A vase', cone: 'A cone', ball: 'A ball' }[shape]],
      disk: ['Radius = height of curve', 'Area πx'],
      whole: ['Every slice added up', 'The integral'],
      ask: ['The whole vase', solved ? 'V = 8π' : 'V = ?'],
    }
    return captions[mode]
  },
  Explorer,
}
