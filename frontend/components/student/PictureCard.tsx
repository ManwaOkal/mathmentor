import LiveCanvas, { type Draw } from '../landing/lessons/LiveCanvas'

/** The dark card that MathMentor draws on. */
export const nightCard = 'demo-rise demo-night m-0 overflow-hidden rounded-xl text-white'

interface PictureCardProps {
  /** Describes the picture to someone who cannot see it */
  label: string
  draw: Draw
  /** Width divided by height */
  ratio?: number
  children?: React.ReactNode
}

/** A moving picture, with a caption under it. */
export default function PictureCard({ label, draw, ratio = 1.6, children }: PictureCardProps) {
  return (
    <figure className={nightCard}>
      <div className="relative" style={{ aspectRatio: ratio }}>
        <LiveCanvas draw={draw} still={6} role="img" aria-label={label} />
      </div>
      {children && <figcaption className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-3.5 pb-3 pt-0.5 text-[13px] text-slate-200">{children}</figcaption>}
    </figure>
  )
}
