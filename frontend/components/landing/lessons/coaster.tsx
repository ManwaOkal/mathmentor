'use client'

import { useRef, useState } from 'react'
import { Frac, Maths, Sup, V } from '../demoUi'
import { AMBER, blend, CYAN, during, ease, glow, GREEN, GREY, heightAt, heightsOf, line, PINK, pointOn, rgba, spark, TAU, trace, WHITE, words, type Point } from './draw'
import ExplorerScreen, { Slider } from './ExplorerScreen'
import { HELLO, type Lesson } from './lesson'
import LiveCanvas from './LiveCanvas'

/** What the sign of the slope says about a roller coaster track, y = x³ − 3x. */

type View = { mode: 'climb' | 'drop' | 'top' | 'both' | 'ride' | 'ask' }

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
  words(ctx, '+', [area.left - 7, (area.top + zero) / 2], { size: 12, color: rgba(CYAN) })
  words(ctx, '−', [area.left - 7, (zero + area.bottom) / 2 + 2], { size: 12, color: rgba(PINK) })
  spark(ctx, place(x, curve.slope(x)), 2.6, steepness(curve.slope(x)))
}

const carSize = (w: number, h: number) => Math.min(8.5, Math.max(4.4, Math.min(w * 0.024, h * 0.045)))

/** Which way the train is going, and the sign of the slope that says so. */
function drawReading(ctx: CanvasRenderingContext2D, slope: number) {
  const reading = Math.abs(slope) < 0.4 ? 'Flat: slope 0' : slope > 0 ? 'Up: slope +' : 'Down: slope −'
  words(ctx, reading, [12, 16], { size: 12, align: 'left', color: rgba(steepness(slope)), plain: true })
}

/** The part of the track that the train goes over again and again. */
const STRETCHES: Partial<Record<View['mode'], [number, number]>> = { climb: [-2, -1.25], drop: [-0.75, 0.7] }
const THROUGH_THE_DIP: [number, number] = [0.2, 1.8]
const LAP = 4.4

/** Signs beside the track: where, which sign, and how far to the side. */
type Sign = [x: number, sign: string, dx: number, dy: number]
const HILL: Sign[] = [[-1.7, '+', -13, -5], [-0.2, '−', 13, -5]]
const DIP: Sign[] = [[0.3, '−', 14, -3], [1.72, '+', -14, -3]]

function Picture({ view: { mode }, solved }: { view: View; solved: boolean }) {
  const scene = useRef({ key: '', t: 0, x: COASTER.from })
  return (
    <LiveCanvas
      draw={(ctx, w, h, _, dt) => {
        const now = scene.current
        const answered = mode === 'ask' && solved
        const key = `${mode}${answered}`
        if (now.key !== key) Object.assign(now, { key, t: 0, x: mode === 'ask' ? 0 : COASTER.from + 0.2 })
        const still = dt > 1
        now.t += dt
        ctx.globalAlpha = answered ? 1 : during(now.t, 0, 0.4)

        const both = mode === 'both'
        // In a tall picture the track stays as steep as it looks in a wide one
        const tall = Math.min((both ? h * 0.56 : h - 16) - 34, w * 0.72)
        const top = both ? 34 : (h + 18 - tall) / 2
        const area: Area = { left: 16, right: w - 12, top, bottom: top + tall }
        const place = drawTrack(ctx, area, COASTER)
        const size = carSize(w, h)

        const stretch = answered ? THROUGH_THE_DIP : STRETCHES[mode]
        const rest = mode === 'top' ? -1 : 1
        let seen = 1
        if (stretch) {
          const part = still ? LAP / 2 : now.t % LAP
          now.x = stretch[0] + (stretch[1] - stretch[0]) * during(part, 0.1, LAP - 1)
          seen = still ? 1 : during(part, 0, 0.3) * (1 - during(part, LAP - 0.3, LAP))
        } else if (mode === 'top' || mode === 'ask') now.x = ease(now.x, rest, dt, 1.6)
        else if (still) now.x = -1.6
        else {
          // Faster low down than high up, as a real one is
          const pace = w * (0.2 + (0.13 * (3 - COASTER.height(now.x))) / 6)
          now.x += ((dt * pace) / (area.right - area.left)) * (COASTER.to - COASTER.from) * Math.cos(lean(place, COASTER.slope(now.x)))
          if (now.x > COASTER.to) now.x = COASTER.from
        }

        const { x } = now
        const at = place(x, COASTER.height(x))
        const slope = COASTER.slope(x)
        ctx.save()
        ctx.globalAlpha *= seen
        drawTrain(ctx, place, COASTER, x, size)
        drawTouch(ctx, place, at, slope, w * 0.13, steepness(slope))
        spark(ctx, at, 2.2, steepness(slope))
        drawReading(ctx, slope)
        ctx.restore()
        if (both) drawSlopes(ctx, { ...area, top: h * 0.66, bottom: h - 7 }, COASTER, x)

        const known = mode === 'top' ? during(now.t, 1.4, 2) : 1
        for (const [where, sign, dx, dy] of mode === 'top' ? HILL : mode === 'ask' ? DIP : []) {
          const [px, py] = place(where, COASTER.height(where))
          const hidden = mode === 'ask' && !solved
          words(ctx, hidden ? '?' : sign, [px + dx, py + dy], { size: 17, color: rgba(hidden ? WHITE : sign === '+' ? CYAN : PINK, known) })
        }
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

export const COASTER_LESSON: Lesson<View> = {
  title: 'Slope of a Roller Coaster',
  about: 'MathMentor shows a student how the sign of the slope tells when a roller coaster goes up, goes down or is flat',
  plan: ['Going up: slope is +', 'Going down: slope is −', 'Flat: slope is 0', 'Read the derivative'],
  lines: [
    {
      from: 'tutor',
      parts: [HELLO, 'Watch the train. It’s going up, so its height is growing. That means the slope of the track is positive (+).'],
      view: { mode: 'climb' },
      pause: 1500,
    },
    { from: 'student', text: 'What happens when it goes down the other side?' },
    {
      from: 'tutor',
      parts: ['Now its height is shrinking, so the slope is negative (−). See the bright line touching the track? It tips up when the slope is + and down when it’s −.'],
      view: { mode: 'drop' },
      pause: 1500,
    },
    { from: 'student', text: 'And right at the top? It isn’t going up or down there.' },
    {
      from: 'tutor',
      parts: ['Exactly, it’s flat for a moment, so the slope is 0. Now read the signs from left to right: +, 0, −. Up, flat, down. That’s how you know it’s the top of a hill.'],
      view: { mode: 'top' },
      pause: 1500,
    },
    { from: 'student', text: 'Can I work that out without seeing the track?' },
    {
      from: 'tutor',
      parts: [
        'Yes, that’s what the derivative is for. This track is',
        <Maths key="y"><V>y</V> = {x}<Sup>3</Sup> − 3{x},</Maths>,
        'so its slope is',
        <Maths key="dy"><Frac top={<>d<V>y</V></>} bottom={<>d{x}</>} /> = 3{x}<Sup>2</Sup> − 3.</Maths>,
        'It’s the lower graph. Above 0 the train goes up, and below 0 it goes down.',
      ],
      view: { mode: 'both' },
      pause: 3000,
    },
    { from: 'student', text: 'At x = 0 I get −3. It’s negative, so the train is going down!' },
    { from: 'tutor', parts: ['You’ve got it! Now you try. Look at the bottom of the dip. How does the sign of the slope change as the train goes through it?'], view: { mode: 'ask' } },
  ],
  answers: [
    { text: 'From + to −', feedback: 'That’s a hill: up, then down. In the dip, which way is the train going just before the bottom?' },
    { text: 'From − to +', feedback: 'Yes! Down into the dip is −, flat at the bottom is 0, and up the other side is +.', correct: true },
    { text: 'It stays −', feedback: 'It is − on the way down, yes. But after the bottom, which way does the train go?' },
    { text: 'I’m stuck', feedback: 'No problem. Is the train going up or down just before the bottom? And just after?' },
  ],
  followUps: [
    {
      ask: 'What does a slope of −3 tell me?',
      reply: ['Two things. The minus sign says the track is going down. The 3 says how steep it is: for every 1 you move across, it drops about 3.'],
      view: { mode: 'drop' },
    },
    {
      ask: 'How do I find the top of the hill exactly?',
      reply: ['Find where the slope is 0. Solve', <Maths key="s">3{x}<Sup>2</Sup> − 3 = 0</Maths>, 'and you get x = −1 and x = 1. Then check the signs. At x = −1 they go from + to −, so that one is the hill.'],
      view: { mode: 'top' },
    },
    {
      ask: 'Is speed a slope too?',
      reply: ['Yes! On a graph of how far you are from home, + means you’re moving away, − means you’re coming back, and 0 means you’re standing still.'],
      view: { mode: 'ride' },
    },
  ],
  Picture,
  caption: ({ mode }, solved) => {
    const captions: Record<View['mode'], [React.ReactNode, React.ReactNode]> = {
      climb: ['Going up', 'Slope +'],
      drop: ['Going down', 'Slope −'],
      top: ['Top of the hill', '+ 0 −'],
      both: ['Track and slope', '+ up, − down'],
      ride: ['Up, down and up again', '+ − +'],
      ask: ['Bottom of the dip', solved ? '− 0 +' : '? 0 ?'],
    }
    return captions[mode]
  },
  Explorer,
}
