import { AMBER, camera, during, glow, line, rgba, TAU, trace, WHITE, type Point, type Solid } from './draw'

/** Draws solids of revolution: a curve spun around the x-axis, whole or cut into disks. */

/** How far the curve is from the axis at x, from 0 to LENGTH */
export type Radius = (x: number) => number
export const LENGTH = 4

/** The volume of the disks together. Each one is as wide as the curve at its right edge, or at its middle. */
export function addDisks(radius: Radius, count: number, edge = 1) {
  const thick = LENGTH / count
  return Array.from({ length: count }, (_, n) => Math.PI * radius((n + edge) * thick) ** 2 * thick).reduce((sum, disk) => sum + disk, 0)
}

type Camera = ReturnType<typeof camera>

/** Violet at one end of the solid and blue-green at the other. */
const hueAt = (x: number) => 262 - (x / LENGTH) * 74

export const around = (x: number, r: number, angle: number): Solid => [x - LENGTH / 2, r * Math.cos(angle), r * Math.sin(angle)]

/** The surface the curve sweeps out, turned as far as `swept`. */
export function drawSurface(ctx: CanvasRenderingContext2D, look: Camera, radius: Radius, swept = TAU, alpha = 1, hue?: number) {
  const [along, across] = [24, 36]
  const origin = look([0, 0, 0]).near
  const pieces: { corners: Point[]; near: number; color: string }[] = []
  for (let i = 0; i < along; i++) {
    const [x0, x1] = [(i * LENGTH) / along, ((i + 1) * LENGTH) / along]
    const [r0, r1] = [radius(x0), radius(x1)]
    const rise = Math.atan2(r1 - r0, x1 - x0)
    for (let j = 0; j < across; j++) {
      const [a0, a1] = [(j * TAU) / across, ((j + 1) * TAU) / across]
      if (a0 >= swept) break
      const corners = [around(x0, r0, a0), around(x1, r1, a0), around(x1, r1, Math.min(a1, swept)), around(x0, r0, Math.min(a1, swept))].map(look)
      // Which way this piece faces decides how light it is, and whether we see its inside
      const middle = (a0 + a1) / 2
      const normal: Solid = [-Math.sin(rise), Math.cos(rise) * Math.cos(middle), Math.cos(rise) * Math.sin(middle)]
      const facing = look(normal).near - origin
      const lit = Math.max(0, normal[1] * 0.65 + normal[2] * 0.45 - normal[0] * 0.3)
      const light = facing > 0 ? 34 + lit * 36 + Math.max(0, lit - 0.75) * 60 : 17 + Math.abs(facing) * 12
      pieces.push({
        corners: corners.map(({ at }) => at),
        near: corners.reduce((sum, { near }) => sum + near, 0),
        color: `hsl(${hue ?? hueAt((x0 + x1) / 2)} ${facing > 0 ? 82 : 60}% ${light}%)`,
      })
    }
  }
  pieces.sort((a, b) => a.near - b.near)
  ctx.save()
  ctx.globalAlpha *= alpha
  for (const { corners, color } of pieces) {
    trace(ctx, corners, true)
    ctx.fillStyle = color
    ctx.fill()
    // Covers the hairline gaps between pieces
    ctx.strokeStyle = color
    ctx.lineWidth = 0.6
    if (alpha === 1) ctx.stroke()
  }
  ctx.restore()
}

/** One flat cylinder, standing on the axis. */
export function drawDisk(ctx: CanvasRenderingContext2D, look: Camera, from: number, to: number, r: number, { hue = hueAt((from + to) / 2), alpha = 1, edge = 0.5 } = {}) {
  if (r < 0.01) return
  const ring = (x: number) => Array.from({ length: 40 }, (_, n) => look(around(x, r, (n * TAU) / 40)).at)
  // The nearer face is drawn last
  const [back, front] = look([to, 0, 0]).near > look([from, 0, 0]).near ? [ring(from), ring(to)] : [ring(to), ring(from)]
  const slide: Point = [front[0][0] - back[0][0], front[0][1] - back[0][1]]
  // The two places where the side of the disk goes out of sight
  const reach = back.map(([x, y]) => x * slide[1] - y * slide[0])
  const [most, least] = [reach.indexOf(Math.max(...reach)), reach.indexOf(Math.min(...reach))]
  const side = ctx.createLinearGradient(...back[most], ...back[least])
  const [upper, lower] = back[most][1] < back[least][1] ? [0, 1] : [1, 0]
  side.addColorStop(upper, `hsl(${hue} 85% 66%)`)
  side.addColorStop(0.5, `hsl(${hue} 78% 48%)`)
  side.addColorStop(lower, `hsl(${hue} 70% 26%)`)
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.fillStyle = side
  trace(ctx, back, true)
  ctx.fill()
  trace(ctx, [back[most], front[most], front[least], back[least]], true)
  ctx.fill()
  trace(ctx, front, true)
  ctx.fillStyle = `hsl(${hue} 72% 56%)`
  ctx.fill()
  ctx.strokeStyle = rgba(WHITE, edge)
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.restore()
}

export function drawDisks(ctx: CanvasRenderingContext2D, look: Camera, radius: Radius, count: number, until = LENGTH) {
  const thick = LENGTH / count
  const order = Array.from({ length: count }, (_, n) => n)
  if (look([1, 0, 0]).near < look([0, 0, 0]).near) order.reverse()
  for (const n of order) {
    const alpha = during(until, n * thick, n * thick + 0.4)
    if (alpha) drawDisk(ctx, look, n * thick, (n + 1) * thick, radius((n + 1) * thick), { alpha, edge: count > 24 ? 0.22 : 0.5 })
  }
}

export function drawAxis(ctx: CanvasRenderingContext2D, look: Camera, from: number, to: number) {
  line(ctx, look([from - LENGTH / 2, 0, 0]).at, look([to - LENGTH / 2, 0, 0]).at, rgba(WHITE, 0.45), 1, [4, 4])
}

export function drawCurve(ctx: CanvasRenderingContext2D, look: Camera, radius: Radius, angle = 0) {
  trace(ctx, Array.from({ length: 61 }, (_, n) => look(around((n * LENGTH) / 60, radius((n * LENGTH) / 60), angle)).at))
  glow(ctx, AMBER, 2)
}

export const TILT = 0.24
