import { AMBER, blend, CYAN, glow, PINK, trace, type Point } from './draw'

/** Draws curves, and the straight lines that touch them. */

export interface Curve {
  height: (x: number) => number
  slope: (x: number) => number
  from: number
  to: number
  /** The heights, and the slopes, that the picture has room for */
  heights: [number, number]
  slopes: [number, number]
}

export interface Area {
  left: number
  right: number
  top: number
  bottom: number
}

/** Where a point of a graph goes in the picture. */
export const placeIn =
  ({ left, right, top, bottom }: Area, { from, to }: Pick<Curve, 'from' | 'to'>, [low, high]: [number, number]) =>
  (x: number, y: number): Point => [left + ((x - from) / (to - from)) * (right - left), bottom - ((y - low) / (high - low || 1)) * (bottom - top)]

export const steps = ({ from, to }: Curve, count: number, until = to) => Array.from({ length: count + 1 }, (_, n) => from + ((until - from) * n) / count)

/** Blue where the track climbs, pink where it drops, and yellow where it is flat. */
export const steepness = (slope: number) => blend(AMBER, slope > 0 ? CYAN : PINK, Math.min(1, Math.abs(slope) / 1.4))

/** How the track leans in the picture, which is stretched to fit its box. */
export function lean(place: (x: number, y: number) => Point, slope: number) {
  const [from, to] = [place(0, 0), place(1, slope)]
  return Math.atan2(to[1] - from[1], to[0] - from[0])
}

/** A straight line through a point of the graph. */
export function drawTouch(ctx: CanvasRenderingContext2D, place: (x: number, y: number) => Point, at: Point, slope: number, reach: number, color: string) {
  const angle = lean(place, slope)
  const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach]
  trace(ctx, [[at[0] - dx, at[1] - dy], [at[0] + dx, at[1] + dy]])
  glow(ctx, color, 1.7)
}
