'use client'

import { useRef, useState } from 'react'
import { Frac, Maths, Sup, V } from '../demoUi'
import { AMBER, blend, camera, CYAN, during, ease, glow, GREEN, GREY, line, PINK, pointOn, rgba, spark, trace, VIOLET, WHITE, words, type Point, type Solid } from './draw'
import ExplorerScreen, { Slider } from './ExplorerScreen'
import { HELLO, type Lesson } from './lesson'
import LiveCanvas from './LiveCanvas'

/** The biggest open box that folds from a 12 cm square of card, V = x(12 − 2x)². */

type View = { mode: 'fold' | 'sizes' | 'top' | 'check' | 'ask' }

const CARD = 12
const MOST_CUT = CARD / 2
const BEST = 2
/** The cut that the last question is about */
const TOO_MUCH = 3
const volume = (x: number) => x * (CARD - 2 * x) ** 2
const slopeAt = (x: number) => 12 * (x - 2) * (x - 6)

/* ---------- Drawing ---------- */

interface Box {
  cut: number
  /** From 0, flat, to 1, folded up */
  folded: number
  /** How far the corners have been taken away */
  removed: number
  /** How full it is, from 0 to 1 */
  filled?: number
  fillColor?: string
}

function drawBox(ctx: CanvasRenderingContext2D, middle: Point, scale: number, turn: number, tilt: number, { cut, folded, removed, filled = 0, fillColor = AMBER }: Box) {
  const half = CARD / 2 - cut
  // Sits a little lower as it gets taller, so that it stays in the middle
  const look = camera([middle[0], middle[1] + (cut * folded * scale) / 2.4], scale, turn, tilt)
  const face = (corners: Solid[], color: string, alpha: number, edge = 0.9) => {
    trace(ctx, corners.map((corner) => look(corner).at), true)
    ctx.fillStyle = rgba(color, alpha)
    ctx.fill()
    ctx.strokeStyle = rgba(WHITE, edge * 0.75)
    ctx.lineWidth = 1
    ctx.stroke()
  }

  // The four corners that are cut away
  if (removed < 1 && cut > 0.05) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const away = removed * 1.6
      const at = (x: number, z: number): Solid => [sx * (x + away), -removed * 1.5, sz * (z + away)]
      face([at(half, half), at(6, half), at(6, 6), at(half, 6)], PINK, 0.55 * (1 - removed), 1 - removed)
    }
  }
  face([[-half, 0, -half], [half, 0, -half], [half, 0, half], [-half, 0, half]], VIOLET, 0.62)

  const angle = (folded * Math.PI) / 2
  const [out, up] = [Math.cos(angle) * cut, Math.sin(angle) * cut]
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => {
    const at = (along: number, far: number, height: number): Solid => (dx ? [dx * far, height, along] : [along, height, dz * far])
    const corners = [at(-half, half, 0), at(half, half, 0), at(half, half + out, up), at(-half, half + out, up)]
    // Sides that face you are lighter, as if lit from where you are
    const facing = look([dx, 0, dz]).near - look([0, 0, 0]).near
    return { corners, near: look(at(0, half, 0)).near, color: blend('49,46,129', CYAN, 0.55 + facing * 0.35) }
  })
  sides.sort((a, b) => a.near - b.near)
  sides.slice(0, 2).forEach(({ corners, color }) => face(corners, color, 0.78))
  if (filled > 0.01) {
    const level = cut * filled
    const wall = (from: Solid, to: Solid) => face([from, to, [to[0], level, to[2]], [from[0], level, from[2]]], fillColor, 0.3, 0)
    const floor: Solid[] = [[-half, 0, -half], [half, 0, -half], [half, 0, half], [-half, 0, half]]
    floor.forEach((corner, n) => wall(corner, floor[(n + 1) % 4]))
    face(floor.map(([x, , z]): Solid => [x, level, z]), fillColor, 0.5, 0.6)
  }
  sides.slice(2).forEach(({ corners, color }) => face(corners, color, filled ? 0.4 : 0.6))
  return look
}

interface Area {
  left: number
  right: number
  top: number
  bottom: number
}

/** The volume for every size of cut, drawn up to `until`. */
function drawVolumes(ctx: CanvasRenderingContext2D, { left, right, top, bottom }: Area, x: number, until: number, { tangent = 0, color = CYAN, size = 10 } = {}) {
  const place = (cut: number, amount: number): Point => [left + (cut / MOST_CUT) * (right - left), bottom - (amount / 140) * (bottom - top)]
  line(ctx, [left, top - 4], [left, bottom], rgba(WHITE, 0.3))
  line(ctx, [left, bottom], [right + 3, bottom], rgba(WHITE, 0.3))
  for (const cut of [2, 4, 6]) words(ctx, String(cut), [place(cut, 0)[0], bottom + size * 0.85], { size: size * 0.9, color: rgba(GREY) })
  words(ctx, 'V', [left - size * 0.8, top], { size: size * 1.1, italic: true })
  words(ctx, 'x', [right + size, bottom], { size: size * 1.05, italic: true })

  const curve = (to: number) => Array.from({ length: 61 }, (_, n) => place((to * n) / 60, volume((to * n) / 60)))
  trace(ctx, curve(MOST_CUT))
  ctx.strokeStyle = rgba(WHITE, 0.16)
  ctx.lineWidth = 1
  ctx.stroke()
  if (until > 0.02) {
    trace(ctx, [...curve(until), place(until, 0), place(0, 0)], true)
    ctx.fillStyle = rgba(VIOLET, 0.16)
    ctx.fill()
    trace(ctx, curve(until))
    glow(ctx, VIOLET, 2)
  }
  const at = place(x, volume(x))
  line(ctx, at, [at[0], bottom], rgba(WHITE, 0.35), 1, [2, 3])
  if (tangent) {
    const slope = slopeAt(x)
    const [from, to] = [place(x - 1, volume(x) - slope), place(x + 1, volume(x) + slope)]
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const reach = ((right - left) * 0.32) / length
    const [dx, dy] = [(to[0] - from[0]) * reach, (to[1] - from[1]) * reach]
    ctx.save()
    ctx.globalAlpha *= tangent
    trace(ctx, [[at[0] - dx, at[1] - dy], [at[0] + dx, at[1] + dy]])
    glow(ctx, Math.abs(slope) < 1 ? AMBER : slope > 0 ? CYAN : PINK, 1.6)
    ctx.restore()
  }
  spark(ctx, at, 2.8, color)
}

/** Cuts to try one after another, to see how the box changes. */
const TRIES = [2, 4, 1, 3]
const EACH = 4.2

function Picture({ view: { mode }, solved }: { view: View; solved: boolean }) {
  const scene = useRef({ mode: '', t: 0, cut: 1, filled: 0 })
  return (
    <LiveCanvas
      draw={(ctx, w, h, _, dt) => {
        const now = scene.current
        if (now.mode !== mode) Object.assign(now, { mode, t: 0 })
        const still = dt > 1
        now.t += dt
        const { t } = now
        const turn = 0.62 + Math.sin((still ? 1 : t) * 0.35) * 0.32
        ctx.globalAlpha = during(t, 0, 0.4)

        if (mode === 'fold') {
          const part = still ? 2.4 : t % EACH
          const cut = still ? 2 : TRIES[Math.floor(t / EACH) % TRIES.length]
          const removed = during(part, 0.6, 1.2)
          const folded = during(part, 1.1, 2) * (1 - during(part, EACH - 0.7, EACH - 0.1))
          drawBox(ctx, [w / 2, h * 0.52], Math.min(w / 20, h / 13), turn, 0.72, { cut, folded, removed: part > EACH - 0.4 ? 1 - during(part, EACH - 0.4, EACH) : removed })
          words(ctx, `x = ${cut}`, [12, h - 13], { size: 12, align: 'left', color: rgba(PINK) })
          return
        }

        const target = mode === 'sizes' ? 0.15 + 5.6 * during(still ? 1 : t % 9, 0.3, 7) : mode === 'check' ? (still ? 1.2 : 2 - Math.cos(t * 0.9) * 1.3) : mode === 'ask' && !solved ? TOO_MUCH : BEST
        now.cut = mode === 'sizes' || mode === 'check' ? target : ease(now.cut, target, dt, 3)
        now.filled = ease(now.filled, mode === 'ask' && solved ? 1 : 0, dt, 2.5)
        drawBox(ctx, [w * 0.27, h * 0.52], Math.min(w * 0.5, h * 0.95) / 15.5, turn, 0.62, { cut: now.cut, folded: 1, removed: 1, filled: now.filled, fillColor: GREEN })
        drawVolumes(ctx, { left: w * 0.6, right: w - 17, top: 36, bottom: h - 18 }, now.cut, mode === 'sizes' ? now.cut : MOST_CUT, {
          tangent: mode === 'sizes' ? 0 : during(t, 0.5, 1.1),
          color: solved && mode === 'ask' ? GREEN : AMBER,
        })
        const slope = slopeAt(now.cut)
        const flat = Math.abs(slope) < 6
        const reading = {
          sizes: slope > 0 ? 'V goes up' : 'V goes down',
          check: flat ? 'Slope 0' : slope > 0 ? 'Slope +' : 'Slope −',
          top: 'Slope 0',
          ask: solved ? 'Slope 0' : 'Slope −36',
        }[mode]
        words(ctx, reading, [12, 16], { size: 12, align: 'left', color: rgba(flat ? AMBER : slope > 0 ? CYAN : PINK), plain: true })
      }}
    />
  )
}

/* ---------- Something to play with ---------- */

function comment(cut: number, folded: boolean) {
  if (!folded) return 'This is your card laid flat. Move the slider to choose how much to cut from each corner, then fold it up.'
  if (Math.abs(cut - BEST) < 0.04) return 'You found it! With x = 2 the box holds 128 cm³, and the slope of the curve is exactly 0.'
  if (cut > 5.7) return 'You have cut away nearly all of the card, so there is no base left to hold anything.'
  if (cut < 0.3) return 'Hardly any sides, so this box is almost a flat tray.'
  return cut < BEST ? 'The slope is positive here, so cutting a little more makes a bigger box.' : 'The slope is negative here, so you have cut too much. Go back a little.'
}

function Explorer({ onClose }: { onClose: () => void }) {
  const [look, setLook] = useState('folded')
  const [cut, setCut] = useState(4)
  const shown = useRef({ cut: 4, folded: 0, turn: 0.6, tilt: 0.62 })
  const drag = useRef<Point | null>(null)
  const folded = look === 'folded'
  const base = CARD - 2 * cut

  return (
    <ExplorerScreen
      label="A square of card that folds into a box: choose how much to cut from each corner, and find the biggest box"
      onClose={onClose}
      options={[{ id: 'flat', label: 'Flat' }, { id: 'folded', label: 'Folded' }]}
      chosen={look}
      onChoose={setLook}
      results={[
        ['Cut x', `${cut.toFixed(1)} cm`],
        ['Base', `${base.toFixed(1)} × ${base.toFixed(1)}`],
        ['Volume', `${volume(cut).toFixed(1)} cm³`],
      ]}
      comment={comment(cut, folded)}
    >
      <div className="demo-night relative min-h-0 flex-1 overflow-hidden rounded-lg">
        <LiveCanvas
          className="cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = pointOn(event.currentTarget, event)
          }}
          onPointerMove={(event) => {
            if (!drag.current) return
            const at = pointOn(event.currentTarget, event)
            shown.current.turn += (at[0] - drag.current[0]) * 0.011
            shown.current.tilt = Math.min(1.4, Math.max(0.15, shown.current.tilt + (at[1] - drag.current[1]) * 0.009))
            drag.current = at
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          draw={(ctx, w, h, _, dt) => {
            const now = shown.current
            now.cut = ease(now.cut, cut, dt, 14)
            now.folded = ease(now.folded, folded ? 1 : 0, dt, 5)
            const wide = w > h * 1.5
            const middle: Point = wide ? [w * 0.29, h * 0.52] : [w * 0.5, h * 0.29]
            const scale = wide ? Math.min(w * 0.55, h * 1.25) / 17 : Math.min(w, h * 0.75) / 17
            drawBox(ctx, middle, scale, now.turn, now.tilt, { cut: now.cut, folded: now.folded, removed: Math.min(1, now.folded * 2) })
            drawVolumes(ctx, wide ? { left: w * 0.6, right: w - 22, top: 18, bottom: h - 20 } : { left: 30, right: w - 24, top: h * 0.64, bottom: h - 20 }, now.cut, MOST_CUT, { tangent: 1, color: AMBER, size: 11 })
            words(ctx, 'Drag to turn', [wide ? 10 : w / 2, wide ? h - 11 : h * 0.56], { size: 10, align: wide ? 'left' : 'center', color: rgba(GREY, 0.9), plain: true })
          }}
        />
      </div>
      <Slider name={`x = ${cut.toFixed(1)} cm`} aria-label="How much to cut from each corner" min={0.1} max={5.9} step={0.1} value={cut} onChange={(event) => setCut(Number(event.target.value))} />
    </ExplorerScreen>
  )
}

/* ---------- The lesson ---------- */

const x = <V>x</V>
const SLOPE = <Frac top={<>d<V>V</V></>} bottom={<>d{x}</>} />

export const BOX_LESSON: Lesson<View> = {
  title: 'The Biggest Box',
  about: 'MathMentor shows a student how the sign of the slope leads to the biggest box that folds from a square of card',
  plan: ['Cut and fold a box', 'See the volume change', 'Follow the sign', 'Find where the slope is 0'],
  lines: [
    {
      from: 'tutor',
      parts: [HELLO, 'This card is 12 cm wide. Cut a square of side', <Maths key="x">{x}</Maths>, 'from each corner, fold up the sides, and you have a box. Let’s find the cut that makes it hold the most.'],
      view: { mode: 'fold' },
      pause: 2600,
    },
    { from: 'student', text: 'Won’t bigger cuts always make a bigger box?' },
    {
      from: 'tutor',
      parts: ['Only at first. Watch the box as the cut grows. It gets taller, so the volume goes up. But the base keeps shrinking, and soon that matters more, so the volume comes back down.'],
      view: { mode: 'sizes' },
      pause: 3600,
    },
    { from: 'student', text: 'So how do I know when to stop cutting?' },
    {
      from: 'tutor',
      parts: ['Look at the slope of the curve. While it’s positive (+), cutting more gives you a bigger box. Once it’s negative (−), you’ve gone too far. In between it’s 0, and that’s the best cut.'],
      view: { mode: 'check' },
      pause: 2800,
    },
    { from: 'student', text: 'How do I find exactly where it’s 0?' },
    {
      from: 'tutor',
      parts: ['Use the derivative. The volume is', <Maths key="v"><V>V</V> = {x}(12 − 2{x})<Sup>2</Sup>,</Maths>, 'and its slope is', <Maths key="d">{SLOPE} = 12({x} − 2)({x} − 6).</Maths>, 'That’s 0 when x is 2 or 6.'],
      view: { mode: 'top' },
      pause: 2200,
    },
    { from: 'student', text: 'It can’t be 6, there’d be no card left. So it’s 2!' },
    { from: 'tutor', parts: ['Yes, 2 cm! Now you try. Say you cut 3 cm instead, where the slope is −36. What is the minus sign telling you?'], view: { mode: 'ask' } },
  ],
  answers: [
    { text: 'Cut more', feedback: 'Find x = 3 on the curve. If you go right from there and cut more, does the volume go up or down?' },
    { text: 'Cut less', feedback: 'Yes! Minus means V is going down as x grows, so go back. At x = 2 the box holds 128 cm³.', correct: true },
    { text: 'The volume is negative', feedback: 'This box still holds 108 cm³. The slope isn’t the volume. It says which way the volume is going.' },
    { text: 'I’m stuck', feedback: 'No problem. Look at the curve just to the right of x = 3. Is it going up or down?' },
  ],
  followUps: [
    {
      ask: 'Where does 128 come from?',
      reply: ['Cutting 2 cm from both ends leaves a base of 8 by 8. The sides are 2 cm tall, so the box holds 8 × 8 × 2 = 128 cm³.'],
      view: { mode: 'top' },
    },
    {
      ask: 'How do I know 2 gives the most, not the least?',
      reply: ['Check the sign on each side. Just before 2 the slope is +, so the volume is going up. Just after 2 it’s −, so it’s going down. Up and then down means a top.'],
      view: { mode: 'check' },
    },
    {
      ask: 'What if my card is a different size?',
      reply: ['The same steps work, and there’s a pattern. The best cut is always one sixth of the width. For 12 cm that’s 2 cm, and for 30 cm it’s 5 cm.'],
      view: { mode: 'fold' },
    },
  ],
  Picture,
  caption: ({ mode }, solved) => {
    const captions: Record<View['mode'], [React.ReactNode, React.ReactNode]> = {
      fold: ['Cut, fold, repeat', '12 cm card'],
      sizes: ['Every cut from 0 to 6', 'Volume V'],
      top: ['Best cut: 2 cm', '128 cm³'],
      check: ['Follow the sign', '+ 0 −'],
      ask: solved ? ['Best cut: 2 cm', '128 cm³'] : ['Cut 3 cm', '108 cm³'],
    }
    return captions[mode]
  },
  Explorer,
}
