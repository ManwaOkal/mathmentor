'use client'

import { useEffect, useRef } from 'react'

/** Draws one moment. `t` is how long it has been playing and `dt` how long since the last moment, in seconds. */
export type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => void

interface LiveCanvasProps extends React.CanvasHTMLAttributes<HTMLCanvasElement> {
  draw: Draw
  /** The moment to show visitors who ask for reduced motion */
  still?: number
}

/**
 * A picture that is drawn afresh for every frame. It fills its box, which must
 * be positioned, and rests while it is off screen.
 */
export default function LiveCanvas({ draw, still = 4, className = '', ...props }: LiveCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const latest = useRef(draw)
  latest.current = draw
  const drawStill = useRef<(() => void) | null>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let frame = 0
    let before = 0
    let t = 0
    let visible = false

    const paint = (dt: number) => {
      const { clientWidth: w, clientHeight: h } = canvas
      if (!w || !h) return
      const sharpness = Math.min(window.devicePixelRatio || 1, 2)
      const [width, height] = [Math.round(w * sharpness), Math.round(h * sharpness)]
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      ctx.setTransform(sharpness, 0, 0, sharpness, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      latest.current(ctx, w, h, t, dt)
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      t = still
      // Long enough that everything has finished moving
      drawStill.current = () => paint(60)
      drawStill.current()
      const observer = new ResizeObserver(() => drawStill.current?.())
      observer.observe(canvas)
      return () => {
        observer.disconnect()
        drawStill.current = null
      }
    }

    const tick = (now: number) => {
      const dt = Math.min((now - before) / 1000, 0.05)
      before = now
      t += dt
      paint(dt)
      frame = requestAnimationFrame(tick)
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return
      visible = entry.isIntersecting
      cancelAnimationFrame(frame)
      if (visible) {
        before = performance.now()
        frame = requestAnimationFrame(tick)
      }
    })
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [still])

  // Without motion, a new picture is only needed when something changes
  useEffect(() => drawStill.current?.())

  return <canvas ref={ref} className={`absolute inset-0 h-full w-full ${className}`} {...props} />
}
