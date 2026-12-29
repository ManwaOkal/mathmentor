/** Small helpers for the live pictures in the demo lessons. */

export const TAU = Math.PI * 2

export const CYAN = '34,211,238'
export const VIOLET = '167,139,250'
export const PINK = '244,114,182'
export const AMBER = '251,191,36'
export const GREEN = '74,222,128'
export const WHITE = '255,255,255'
export const GREY = '148,163,184'

export const rgba = (color: string, alpha = 1) => `rgba(${color},${alpha})`

/** Moves smoothly towards a target, at the same pace whatever the frame rate. */
export const ease = (value: number, target: number, dt: number, rate = 5) => target + (value - target) * Math.exp(-rate * dt)

/** From 0 to 1 between two moments, starting and ending gently. */
export const during = (t: number, from: number, to: number) => {
  const part = Math.min(1, Math.max(0, (t - from) / (to - from)))
  return part * part * (3 - 2 * part)
}

export type Point = [number, number]

export function trace(ctx: CanvasRenderingContext2D, points: Point[], close = false) {
  ctx.beginPath()
  points.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  if (close) ctx.closePath()
}

/** A line that seems to give off light: the same path drawn wide and faint, then thin and bright. */
export function glow(ctx: CanvasRenderingContext2D, color: string | CanvasGradient, width: number, alpha = 1) {
  ctx.save()
  ctx.strokeStyle = typeof color === 'string' ? rgba(color) : color
  for (const [wider, faint] of [[5, 0.1], [2.6, 0.22], [1, 1]]) {
    ctx.globalAlpha = alpha * faint
    ctx.lineWidth = width * wider
    ctx.stroke()
  }
  ctx.restore()
}

export function line(ctx: CanvasRenderingContext2D, from: Point, to: Point, color: string, width = 1, dash: number[] = []) {
  ctx.save()
  ctx.setLineDash(dash)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  trace(ctx, [from, to])
  ctx.stroke()
  ctx.restore()
}

/** A bright dot with a halo. */
export function spark(ctx: CanvasRenderingContext2D, [x, y]: Point, radius: number, color: string, alpha = 1) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius * 4)
  halo.addColorStop(0, rgba(color, 0.55 * alpha))
  halo.addColorStop(1, rgba(color, 0))
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(x, y, radius * 4, 0, TAU)
  ctx.fill()
  ctx.fillStyle = rgba(WHITE, alpha)
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()
}

export function arrow(ctx: CanvasRenderingContext2D, from: Point, to: Point, color: string, width = 2) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0])
  const head = width * 3.4
  line(ctx, from, [to[0] - Math.cos(angle) * head * 0.7, to[1] - Math.sin(angle) * head * 0.7], color, width)
  ctx.fillStyle = color
  trace(ctx, [to, ...[2.65, -2.65].map((turn): Point => [to[0] + Math.cos(angle + turn) * head, to[1] + Math.sin(angle + turn) * head])], true)
  ctx.fill()
}

interface WordStyle {
  size?: number
  color?: string
  align?: CanvasTextAlign
  /** Italic, as variables are written */
  italic?: boolean
  /** The font the app uses for words, in place of the one for math */
  plain?: boolean
  bold?: boolean
}

export function words(ctx: CanvasRenderingContext2D, text: string, [x, y]: Point, { size = 12, color = rgba(WHITE, 0.85), align = 'center', italic, plain, bold }: WordStyle = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${bold ? '600 ' : ''}${size}px ${plain ? 'Inter, system-ui, sans-serif' : `${italic ? 'KaTeX_Math' : 'KaTeX_Main'}, Georgia, serif`}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

/** Where a pointer is on a canvas, in the units it is drawn in, even if the demo has been scaled to fit. */
export function pointOn(canvas: HTMLCanvasElement, event: { clientX: number; clientY: number }): Point {
  const box = canvas.getBoundingClientRect()
  return [((event.clientX - box.left) / box.width) * canvas.clientWidth, ((event.clientY - box.top) / box.height) * canvas.clientHeight]
}

/** A color part of the way between two others. */
export function blend(from: string, to: string, part: number) {
  const [a, b] = [from, to].map((color) => color.split(',').map(Number))
  return a.map((value, n) => Math.round(value + (b[n] - value) * part)).join(',')
}

/** Heights at even steps along a line somebody drew, smoothed. Nothing if it was too short to use. */
export function heightsOf(stroke: Point[], count = 160): number[] | null {
  if (stroke.length < 5) return null
  const forwards = stroke[0][0] <= stroke[stroke.length - 1][0] ? stroke : [...stroke].reverse()
  // A graph has one height for each x, so parts that turn back are left out
  const kept = forwards.filter(([x], n) => forwards.slice(0, n).every(([earlier]) => earlier < x))
  const [start, end] = [kept[0][0], kept[kept.length - 1][0]]
  if (kept.length < 3 || end - start < 60) return null
  let at = 1
  let heights = Array.from({ length: count }, (_, n) => {
    const x = start + ((end - start) * n) / (count - 1)
    while (at < kept.length - 1 && kept[at][0] < x) at++
    const [before, after] = [kept[at - 1], kept[at]]
    return before[1] + ((after[1] - before[1]) * (x - before[0])) / (after[0] - before[0])
  })
  for (let pass = 0; pass < 4; pass++) {
    heights = heights.map((_, n) => {
      const near = heights.slice(Math.max(0, n - 4), n + 5)
      return near.reduce((sum, height) => sum + height, 0) / near.length
    })
  }
  return heights
}

/** The height part of the way along a list of heights. */
export function heightAt(heights: number[], part: number) {
  const at = Math.min(0.99999, Math.max(0, part)) * (heights.length - 1)
  const before = Math.floor(at)
  return heights[before] + (heights[before + 1] - heights[before]) * (at - before)
}

export type Solid = [x: number, y: number, z: number]

/**
 * Looks at a solid shape: x goes right, y goes up and z comes towards you.
 * `turn` swings it around and `tilt` looks down on it. Gives where a point
 * lands on the picture, and how near it is.
 */
export function camera(middle: Point, scale: number, turn: number, tilt: number) {
  const [ct, st, cl, sl] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)]
  return ([x, y, z]: Solid): { at: Point; near: number } => {
    const [across, towards] = [x * ct + z * st, z * ct - x * st]
    return { at: [middle[0] + across * scale, middle[1] - (y * cl - towards * sl) * scale], near: towards * cl + y * sl }
  }
}
