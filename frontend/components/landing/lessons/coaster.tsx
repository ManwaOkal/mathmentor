'use client'

import { useRef, useState } from 'react'
import { Frac, Maths, Sup, V } from '../demoUi'
import { AMBER, blend, CYAN, during, ease, glow, GREEN, GREY, heightAt, heightsOf, line, PINK, pointOn, rgba, spark, TAU, trace, WHITE, words, type Point } from './draw'
import ExplorerScreen, { Slider } from './ExplorerScreen'
import { HELLO, type Lesson } from './lesson'
import LiveCanvas from './LiveCanvas'

/** The derivative as the slope of a roller coaster track, y = x³ − 3x. */

type View = { mode: 'ride' | 'points' | 'both' | 'top' | 'dip' | 'ask'; gap?: number }

interface Curve {
  height: (x: number) => number
  slope: (x: number) => number
  from: number
  to: number
  /** The heights, and the slopes, that the picture has room for */
  heights: [number, number]
  slopes: [number, number]
}

const COASTER: Curve = {
  height: (x) => x ** 3 - 3 * x,
  slope: (x) => 3 * x ** 2 - 3,
  from: -2.1,
  to: 2.1,
  heights: [-3, 3],
  slopes: [-4, 10.5],
}
const PARABOLA: Curve = { height: (x) => x ** 2, slope: (x) => 2 * x, from: -2, to: 2, heights: [0, 4], slopes: [-4.4, 4.4] }
const WAVE: Curve = { height: Math.sin, slope: Math.cos, from: -TAU / 2, to: TAU / 2, heights: [-1, 1], slopes: [-1.2, 1.2] }

/** Turns a line somebody drew into a track. */
function trackFrom(stroke: Point[], h: number): Curve | null {
  const drawn = heightsOf(stroke)
  if (!drawn) return null
  const heights = drawn.map((y) => 3 - (y / h) * 6)
  const height = (x: number) => heightAt(heights, (x + 2) / 4)
  const slope = (x: number) => {
    const [before, after] = [Math.max(-2, x - 0.05), Math.min(2, x + 0.05)]
    return (height(after) - height(before)) / (after - before)
  }
  const slopes = Array.from({ length: 81 }, (_, n) => slope(-2 + n / 20))
  const most = Math.max(1, ...slopes.map(Math.abs)) * 1.1
  return { height, slope, from: -2, to: 2, heights: [Math.min(...heights), Math.max(...heights)], slopes: [-most, most] }
}

/* ---------- Drawing ---------- */

interface Area {
  left: number
  right: number
  top: number
  bottom: number
}

/** Where a point of a graph goes in the picture. */
const placeIn =
  ({ left, right, top, bottom }: Area, { from, to }: Curve, [low, high]: [number, number]) =>
  (x: number, y: number): Point => [left + ((x - from) / (to - from)) * (right - left), bottom - ((y - low) / (high - low || 1)) * (bottom - top)]

const steps = ({ from, to }: Curve, count: number, until = to) => Array.from({ length: count + 1 }, (_, n) => from + ((until - from) * n) / count)

/** Blue where the track climbs, pink where it drops, and yellow where it is flat. */
const steepness = (slope: number) => blend(AMBER, slope > 0 ? CYAN : PINK, Math.min(1, Math.abs(slope) / 1.4))

function drawTrack(ctx: CanvasRenderingContext2D, area: Area, curve: Curve) {
  const place = placeIn(area, curve, curve.heights)
  const ground = area.bottom + 7
  const track = steps(curve, 90).map((x) => place(x, curve.height(x)))

  // The frame that holds the track up
  const posts = Math.max(8, Math.round((area.right - area.left) / 17))
  const tops = steps(curve, posts).map((x) => place(x, curve.height(x)))
  tops.forEach(([x, y], n) => {
    line(ctx, [x, y], [x, ground], rgba(GREY, 0.24))
    const next = tops[n + 1]
    if (!next) return
    for (let low = ground; low - 13 > Math.max(y, next[1]); low -= 13) line(ctx, [x, low], [next[0], low - 13], rgba(GREY, 0.11))
  })
  line(ctx, [area.left - 4, ground], [area.right + 4, ground], rgba(GREY, 0.35))

  trace(ctx, track.map(([x, y]) => [x, y + 3.2]))
  ctx.strokeStyle = rgba(WHITE, 0.28)
  ctx.lineWidth = 1
  ctx.stroke()
  const color = ctx.createLinearGradient(area.left, 0, area.right, 0)
  steps(curve, 30).forEach((x, n) => color.addColorStop(n / 30, rgba(steepness(curve.slope(x)))))
  trace(ctx, track)
  glow(ctx, color, 2)
  return place
}

/** How the track leans in the picture, which is stretched to fit its box. */
function lean(place: (x: number, y: number) => Point, slope: number) {
  const [from, to] = [place(0, 0), place(1, slope)]
  return Math.atan2(to[1] - from[1], to[0] - from[0])
}

/** A train of three cars, the first of them at x. */
function drawTrain(ctx: CanvasRenderingContext2D, place: (x: number, y: number) => Point, curve: Curve, x: number, size: number) {
  const across = place(1, 0)[0] - place(0, 0)[0]
  let at = x
  for (let car = 0; car < 3; car++) {
    const angle = lean(place, curve.slope(at))
    if (at >= curve.from) {
      const [px, py] = place(at, curve.height(at))
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(angle)
      ctx.fillStyle = rgba(car ? '129,140,248' : AMBER)
      ctx.beginPath()
      ctx.roundRect(-size, -size * 1.45, size * 2, size * 1.05, [size * 0.3, size * (car ? 0.3 : 0.8), size * 0.25, size * 0.25])
      ctx.fill()
      // Somebody with their arms in the air
      ctx.strokeStyle = rgba(WHITE, 0.9)
      ctx.lineWidth = Math.max(0.8, size * 0.16)
      trace(ctx, [[-size * 0.5, -size * 2.5], [0, -size * 1.6], [size * 0.5, -size * 2.5]])
      ctx.stroke()
      ctx.fillStyle = rgba(WHITE)
      for (const [cx, cy, r] of [[0, -size * 1.85, 0.36], [-size * 0.55, -size * 0.25, 0.28], [size * 0.55, -size * 0.25, 0.28]]) {
        ctx.beginPath()
        ctx.arc(cx, cy, size * r, 0, TAU)
        ctx.fill()
      }
      ctx.restore()
    }
    // The next car is a little way back along the track
    for (let n = 0; n < 6; n++) at -= ((size * 2.35) / 6 / across) * Math.cos(lean(place, curve.slope(at)))
  }
}

/** A straight line through a point of the graph. */
function drawTouch(ctx: CanvasRenderingContext2D, place: (x: number, y: number) => Point, at: Point, slope: number, reach: number, color: string) {
  const angle = lean(place, slope)
  const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach]
  trace(ctx, [[at[0] - dx, at[1] - dy], [at[0] + dx, at[1] + dy]])
  glow(ctx, color, 1.7)
}

/** The slope at every point, drawn up to x and faint after that. */
function drawSlopes(ctx: CanvasRenderingContext2D, area: Area, curve: Curve, x: number) {
  const place = placeIn(area, curve, curve.slopes)
  const zero = place(0, 0)[1]
  const all = (until = curve.to) => steps(curve, 80, until).map((at) => place(at, curve.slope(at)))
  for (const [color, top, bottom] of [[CYAN, area.top, zero], [PINK, zero, area.bottom]] as const) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(area.left, top, area.right - area.left, bottom - top)
    ctx.clip()
    trace(ctx, [[area.left, zero], ...all(x), [place(x, 0)[0], zero]], true)
    ctx.fillStyle = rgba(color, 0.2)
    ctx.fill()
    trace(ctx, all())
    ctx.strokeStyle = rgba(WHITE, 0.2)
    ctx.lineWidth = 1
    ctx.stroke()
    trace(ctx, all(x))
    glow(ctx, color, 1.8)
    ctx.restore()
  }
  line(ctx, [area.left, zero], [area.right, zero], rgba(WHITE, 0.35))
  words(ctx, '0', [area.left - 7, zero], { size: 9.5, color: rgba(WHITE, 0.6) })
  spark(ctx, place(x, curve.slope(x)), 2.6, steepness(curve.slope(x)))
}

const carSize = (w: number, h: number) => Math.min(8.5, Math.max(4.4, Math.min(w * 0.024, h * 0.045)))

const START = -1.6

function Picture({ view: { mode, gap = 0 }, solved }: { view: View; solved: boolean }) {
  const scene = useRef({ mode: '', t: 0, x: START, gap: 0 })
  return (
    <LiveCanvas
      draw={(ctx, w, h, _, dt) => {
        const now = scene.current
        if (now.mode !== mode) Object.assign(now, { mode, t: 0, x: COASTER.from + 0.2, gap })
        const still = dt > 1
        now.t += dt
        now.gap = ease(now.gap, gap, dt, 3)
        ctx.globalAlpha = during(now.t, 0, 0.4)

        const both = mode === 'both' || mode === 'dip'
        const area: Area = { left: 16, right: w - 12, top: 34, bottom: both ? h * 0.56 : h - 16 }
        const place = drawTrack(ctx, area, COASTER)
        const size = carSize(w, h)
        const reach = w * (both ? 0.13 : 0.17)

        if (mode === 'points') {
          const [first, second] = [START, START + now.gap]
          const [a, b] = [first, second].map((x) => place(x, COASTER.height(x)))
          const slope = now.gap < 0.02 ? COASTER.slope(first) : (COASTER.height(second) - COASTER.height(first)) / now.gap
          drawTouch(ctx, place, a, slope, w * 0.62, AMBER)
          spark(ctx, b, 3, PINK)
          spark(ctx, a, 3, CYAN)
          return
        }

        // Faster low down than high up, as a real one is
        const rest = { top: -1, dip: 1, ask: 2 }[mode as string]
        if (rest !== undefined) now.x = ease(now.x, rest, dt, 1.6)
        else if (still) now.x = START
        else {
          const pace = w * (0.2 + (0.13 * (3 - COASTER.height(now.x))) / 6)
          now.x += ((dt * pace) / (area.right - area.left)) * (COASTER.to - COASTER.from) * Math.cos(lean(place, COASTER.slope(now.x)))
          if (now.x > COASTER.to) now.x = COASTER.from
        }
        const { x } = now
        const at = place(x, COASTER.height(x))
        const slope = COASTER.slope(x)
        const color = mode === 'ask' && solved ? GREEN : steepness(slope)
        drawTrain(ctx, place, COASTER, x, size)
        drawTouch(ctx, place, at, slope, mode === 'ask' ? w * 0.13 : reach, color)
        spark(ctx, at, 2.2, color)
        if (both) drawSlopes(ctx, { ...area, top: h * 0.66, bottom: h - 7 }, COASTER, x)
        if (mode === 'top') words(ctx, 'slope = 0', [at[0], at[1] - size * 3.6], { size: 11.5, color: rgba(AMBER, during(now.t, 1.4, 2)) })
        if (mode === 'ask') words(ctx, 'x = 2', [at[0] - size * 5 - 18, at[1] + 2], { size: 11, color: rgba(WHITE, 0.85) })
      }}
    />
  )
}

/* ---------- Something to play with ---------- */

const CURVES: Record<string, Curve> = { coaster: COASTER, parabola: PARABOLA, wave: WAVE }
const OPTIONS = [
  { id: 'coaster', label: 'x³ − 3x' },
  { id: 'parabola', label: 'x²' },
  { id: 'wave', label: 'sin x' },
  { id: 'yours', label: 'Draw' },
]

const show = (value: number) => (Math.abs(value) < 0.005 ? '0' : value.toFixed(2).replace('-', '−'))

function comment(curve: Curve | null, x: number, gap: number) {
  if (!curve) return 'Draw a track from left to right, in one line. Then I’ll put a train on it and graph its slope.'
  const slope = curve.slope(x)
  if (gap > 0.02) return gap < 0.25 ? 'Nearly there! The two points almost meet, and their line almost matches the tangent.' : 'This line joins two points. Slide them closer together and watch its slope settle.'
  if (Math.abs(slope) < 0.01) {
    const [before, after] = [curve.slope(x - 0.1), curve.slope(x + 0.1)]
    if (before > 0 && after < 0) return 'Flat! You are at the top of a hill, so the slope is 0. It goes from positive to negative here.'
    if (before < 0 && after > 0) return 'Flat! You are at the bottom of a dip, so the slope is 0. It goes from negative to positive here.'
    return 'The slope is 0, so the track is flat right here.'
  }
  return slope > 0 ? 'Climbing, so the slope is positive and its graph is above 0. Can you find a place where it is flat?' : 'Dropping, so the slope is negative and its graph is below 0. Can you find a place where it is flat?'
}

function Explorer({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState('coaster')
  const [yours, setYours] = useState<Curve | null>(null)
  const [x, setX] = useState(-1.6)
  const [gap, setGap] = useState(0)
  const stroke = useRef<Point[] | null>(null)
  const dragging = useRef(false)
  const shown = useRef({ x: -1.6, gap: 0 })
  const track = useRef<Area>({ left: 0, right: 1, top: 0, bottom: 1 })

  const curve = kind === 'yours' ? yours : CURVES[kind]
  const second = curve ? Math.min(curve.to, x + gap) : 0
  const joined = curve && second - x > 0.02 ? (curve.height(second) - curve.height(x)) / (second - x) : null

  const choose = (next: string) => {
    setKind(next)
    setGap(0)
    if (next === 'yours') setYours(null)
    else setX(CURVES[next].from * 0.75)
  }

  const drag = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const at = pointOn(event.currentTarget, event)
    if (stroke.current) stroke.current.push(at)
    if (!curve || !dragging.current) return
    const { left, right } = track.current
    let next = Math.min(curve.to, Math.max(curve.from, curve.from + ((at[0] - left) / (right - left)) * (curve.to - curve.from)))
    // Helps a finger stop exactly where the track is flat
    let [low, high] = [next - 0.07, next + 0.07]
    if (low > curve.from && high < curve.to && curve.slope(low) * curve.slope(high) < 0) {
      for (let n = 0; n < 20; n++) {
        next = (low + high) / 2
        if (curve.slope(low) * curve.slope(next) <= 0) high = next
        else low = next
      }
    }
    setX(next)
  }

  const finish = (event: React.PointerEvent<HTMLCanvasElement>) => {
    dragging.current = false
    if (!stroke.current) return
    const drawn = trackFrom(stroke.current, event.currentTarget.clientHeight)
    stroke.current = null
    if (!drawn) return
    setYours(drawn)
    setX(-1.4)
    shown.current.x = drawn.from
  }

  return (
    <ExplorerScreen
      label="A roller coaster track and the graph of its slope: drag the train, or draw a track of your own"
      onClose={onClose}
      options={OPTIONS}
      chosen={kind}
      onChoose={choose}
      results={[
        ['Height', curve ? show(curve.height(x)) : '–'],
        ['Slope here', curve ? show(curve.slope(x)) : '–'],
        ['Slope between', joined === null ? '–' : show(joined)],
      ]}
      comment={comment(curve, x, second - x)}
    >
      <div className="demo-night relative min-h-0 flex-1 overflow-hidden rounded-lg">
        <LiveCanvas
          className={`touch-none ${curve ? 'cursor-ew-resize' : 'cursor-crosshair'}`}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            if (curve) dragging.current = true
            else stroke.current = []
            drag(event)
          }}
          onPointerMove={drag}
          onPointerUp={finish}
          onPointerCancel={() => {
            stroke.current = null
            dragging.current = false
          }}
          draw={(ctx, w, h, _, dt) => {
            if (!curve) {
              if (stroke.current?.length) {
                trace(ctx, stroke.current)
                glow(ctx, GREEN, 2.2)
              } else {
                line(ctx, [w * 0.12, h * 0.62], [w * 0.88, h * 0.62], rgba(WHITE, 0.25), 1.5, [5, 6])
                words(ctx, 'Draw your track here, from left to right', [w / 2, h * 0.44], { size: 12, color: rgba(WHITE, 0.8), plain: true })
              }
              return
            }
            const now = shown.current
            now.x = ease(now.x, x, dt, 12)
            now.gap = ease(now.gap, gap, dt, 12)
            const at = Math.min(curve.to, Math.max(curve.from, now.x))
            // Side by side on a laptop, and one above the other on a phone
            const wide = w > h * 1.7
            const area: Area = wide ? { left: 18, right: w * 0.55, top: 42, bottom: h - 16 } : { left: 20, right: w - 14, top: 34, bottom: h * 0.52 }
            const slopes: Area = wide ? { left: w * 0.62, right: w - 14, top: 24, bottom: h - 12 } : { left: 20, right: w - 14, top: h * 0.68, bottom: h - 10 }
            track.current = area
            const place = drawTrack(ctx, area, curve)
            const here = place(at, curve.height(at))
            const other = Math.min(curve.to, at + now.gap)
            const apart = other - at > 0.02
            drawTrain(ctx, place, curve, at, carSize(w, h) * 1.1)
            drawTouch(ctx, place, here, curve.slope(at), (area.right - area.left) * 0.17, steepness(curve.slope(at)))
            if (apart) {
              drawTouch(ctx, place, here, (curve.height(other) - curve.height(at)) / (other - at), (area.right - area.left) * 0.42, WHITE)
              spark(ctx, place(other, curve.height(other)), 3, PINK)
            }
            spark(ctx, here, 3, steepness(curve.slope(at)))
            drawSlopes(ctx, slopes, curve, at)
            words(ctx, 'Track', [area.left, 13], { size: 10, align: 'left', color: rgba(GREY), plain: true })
            words(ctx, 'Its slope', [slopes.left, wide ? 13 : slopes.top - 11], { size: 10, align: 'left', color: rgba(GREY), plain: true })
          }}
        />
      </div>
      <Slider name={gap > 0.02 ? `${gap.toFixed(2)} apart` : 'One point'} aria-label="Distance to a second point" min={0} max={1.5} step={0.01} value={gap} disabled={!curve} onChange={(event) => setGap(Number(event.target.value))} />
    </ExplorerScreen>
  )
}

/* ---------- The lesson ---------- */

const x = <V>x</V>
const DERIVATIVE = (
  <>
    <Frac top={<>d<V>y</V></>} bottom={<>d{x}</>} /> = 3{x}
    <Sup>2</Sup> − 3
  </>
)

export const COASTER_LESSON: Lesson<View> = {
  title: 'Slope of a Roller Coaster',
  about: 'a student works out the slope of a roller coaster track with MathMentor and discovers the derivative',
  plan: ['See how steep it is', 'Slide two points together', 'Use the power rule', 'Find the top of the hill'],
  lines: [
    {
      from: 'tutor',
      parts: [HELLO, 'This track is', <Maths key="y"><V>y</V> = {x}<Sup>3</Sup> − 3{x}.</Maths>, 'How steep is it right under the train?'],
      step: 0,
      view: { mode: 'ride' },
      pause: 1500,
    },
    { from: 'student', text: 'It keeps changing! How can a curve have one slope?' },
    {
      from: 'tutor',
      parts: ['Good question! Next in your teacher’s plan: join two points on the track with a straight line. Then slide them closer. What do you notice?'],
      step: 1,
      view: { mode: 'points', gap: 1.8 },
      then: [
        { view: { mode: 'points', gap: 1 }, hold: 1500 },
        { view: { mode: 'points', gap: 0.5 }, hold: 1500 },
        { view: { mode: 'points', gap: 0.15 }, hold: 1500 },
        { view: { mode: 'points', gap: 0 }, hold: 2000 },
      ],
    },
    { from: 'student', text: 'It ends up just touching the track at one point!' },
    {
      from: 'tutor',
      parts: ['That’s the tangent, and its slope is the derivative. Step 3 is the shortcut, the power rule:', <Maths key="dy">{DERIVATIVE}</Maths>],
      step: 2,
      view: { mode: 'both' },
      pause: 2600,
    },
    { from: 'student', text: 'So at the very top of the hill, is the slope zero?' },
    {
      from: 'tutor',
      parts: ['Exactly! The track is flat there for a moment. Setting the derivative to 0 is how you find the highest and lowest points of a curve.'],
      step: 3,
      view: { mode: 'top' },
      pause: 900,
    },
    { from: 'tutor', parts: ['Your turn. What is the slope of the track at', <Maths key="two">{x} = 2?</Maths>], view: { mode: 'ask' } },
  ],
  answers: [
    { text: '2', feedback: 'That is how high the track is at x = 2. For the slope, put 2 into 3x² − 3.' },
    { text: '12', feedback: 'So close! 3 × 2² is 12. Now look at the end of 3x² − 3.' },
    { text: '9', feedback: 'Yes! 3 × 2² − 3 = 9. That is a steep climb.', correct: true },
    { text: 'I’m stuck', feedback: 'No problem. Put x = 2 into 3x² − 3. What is 2² first?' },
  ],
  followUps: [
    {
      ask: 'Where is the lowest point of the dip?',
      reply: ['Where the slope is 0 again. Solve', <Maths key="s">3{x}<Sup>2</Sup> − 3 = 0</Maths>, 'and you get x = 1 and x = −1. The hill is at −1, so the dip is at 1.'],
      view: { mode: 'dip' },
    },
    {
      ask: 'What does a negative slope mean?',
      reply: ['You’re going downhill! Look at the lower graph. It drops below 0 between the hill and the dip, just while the train is falling.'],
      view: { mode: 'both' },
    },
    {
      ask: 'Where would I use this?',
      reply: ['Anywhere something changes! Speed is the slope of a distance graph, and acceleration is the slope of a speed graph. Ride designers care a lot about both.'],
      view: { mode: 'ride' },
    },
  ],
  Picture,
  caption: ({ mode, gap = 0 }, solved) => {
    if (mode === 'points') {
      const slope = gap ? (COASTER.height(START + gap) - COASTER.height(START)) / gap : COASTER.slope(START)
      return [gap ? `Points ${gap} apart` : 'One point: a tangent', `Slope ${slope.toFixed(1).replace('-', '−')}`]
    }
    const captions: Record<Exclude<View['mode'], 'points'>, [React.ReactNode, React.ReactNode]> = {
      ride: ['How steep is it here?', 'Slope = ?'],
      both: ['The track and its slope', 'y and dy/dx'],
      top: ['Top of the hill', 'Slope 0'],
      dip: ['Bottom of the dip', 'x = 1'],
      ask: ['At x = 2', solved ? 'Slope 9' : 'Slope = ?'],
    }
    return captions[mode]
  },
  Explorer,
}
