import { Frac, Integral, Maths, Sup, V } from './demoUi'

/** The sticky notes, faint formulas and sketches around the public pages. They are only decoration. */

const x = <V>x</V>
const D = <Frac top="d" bottom={<>d{x}</>} />

const Limit = () => (
  <span className="mr-[0.2em] inline-flex flex-col items-center align-middle leading-none">
    lim
    <span className="mt-[0.15em] text-[0.62em]">
      <V>h</V>→0
    </span>
  </span>
)

const FORMULAS = {
  power: <>{D} {x}<Sup>3</Sup> = 3{x}<Sup>2</Sup></>,
  area: <><Integral from="0" to="2" /> {x}<Sup>2</Sup> d{x} = <Frac top="8" bottom="3" /></>,
  limit: <><Limit /><Frac top={<><V>f</V>({x} + <V>h</V>) − <V>f</V>({x})</>} bottom={<V>h</V>} /></>,
  chain: <><Frac top={<>d<V>y</V></>} bottom={<>d{x}</>} /> = <Frac top={<>d<V>y</V></>} bottom={<>d<V>u</V></>} /> · <Frac top={<>d<V>u</V></>} bottom={<>d{x}</>} /></>,
  volume: <><V>V</V> = π<Integral from="0" to="4" /> <V>y</V><Sup>2</Sup> d{x}</>,
  climbing: <><V>f</V><Sup> ′</Sup>({x}) &gt; 0</>,
  flat: <><V>f</V><Sup> ′</Sup>({x}) = 0</>,
  bending: <><V>f</V><Sup> ″</Sup>({x}) &lt; 0</>,
  sine: <>{D} sin {x} = cos {x}</>,
  growth: <>{D} <V>e</V><Sup>{x}</Sup> = <V>e</V><Sup>{x}</Sup></>,
  log: <><Integral from="1" to="e" /> <Frac top="1" bottom={x} /> d{x} = 1</>,
  product: <>(<V>uv</V>)<Sup>′</Sup> = <V>u</V><Sup>′</Sup><V>v</V> + <V>uv</V><Sup>′</Sup></>,
  speed: <><V>v</V> = <Frac top={<>d<V>s</V></>} bottom={<>d<V>t</V></>} /></>,
}
export type FormulaName = keyof typeof FORMULAS

/* ---------- Sketches ---------- */

export type SketchName = 'tangent' | 'area' | 'strips' | 'points' | 'peak' | 'climb' | 'waves' | 'vase'
type Graph = (x: number) => number

const [WIDTH, HEIGHT, EDGE] = [120, 64, 5]
/** Graphs are drawn on a square from 0 to 1 and stretched to fit. */
const at = (across: number, up: number) => [EDGE + across * (WIDTH - EDGE * 2), HEIGHT - EDGE - up * (HEIGHT - EDGE * 2)].map((value) => value.toFixed(1)).join(' ')
const plot = (graph: Graph, from = 0, to = 1) =>
  Array.from({ length: 41 }, (_, n) => from + ((to - from) * n) / 40)
    .map((value, n) => `${n ? 'L' : 'M'}${at(value, graph(value))}`)
    .join('')
/** A straight line that touches a graph, or crosses it at two points. */
const straight = (graph: Graph, first: number, second: number, from: number, to: number) => {
  const slope = (graph(second) - graph(first)) / (second - first)
  return `M${at(from, graph(first) + slope * (from - first))}L${at(to, graph(first) + slope * (to - first))}`
}

const valley: Graph = (u) => 0.06 + 0.9 * u ** 2
const slopeUp: Graph = (u) => 0.22 + 0.7 * u ** 2
const hill: Graph = (u) => 0.88 - 3.2 * (u - 0.5) ** 2
const growing: Graph = (u) => 0.05 + 0.13 * (Math.exp(2.05 * u) - 1)
const wave: Graph = (u) => 0.5 + 0.42 * Math.sin(u * Math.PI * 3)
const otherWave: Graph = (u) => 0.5 + 0.42 * Math.cos(u * Math.PI * 3)

const Dot = ({ on, u }: { on: Graph; u: number }) => {
  const [cx, cy] = at(u, on(u)).split(' ')
  return <circle cx={cx} cy={cy} r="2.8" fill="currentColor" stroke="none" />
}

// Each sketch has its graph first, then the part that stands out
const SKETCHES: Record<SketchName, [graph: React.ReactNode, detail: React.ReactNode]> = {
  tangent: [<path key="g" d={plot(valley)} />, <g key="d"><path d={straight(valley, 0.6, 0.601, 0.28, 0.92)} /><Dot on={valley} u={0.6} /></g>],
  area: [
    <path key="g" d={plot(slopeUp)} />,
    <path key="d" d={`${plot(slopeUp, 0.15, 0.85)}L${at(0.85, 0)}L${at(0.15, 0)}Z`} fill="currentColor" fillOpacity="0.28" />,
  ],
  strips: [
    <path key="g" d={plot(slopeUp)} />,
    <g key="d" fill="currentColor" fillOpacity="0.22">
      {Array.from({ length: 7 }, (_, n) => (
        <path key={n} d={`M${at(n / 7, 0)}L${at(n / 7, slopeUp((n + 0.5) / 7))}L${at((n + 1) / 7, slopeUp((n + 0.5) / 7))}L${at((n + 1) / 7, 0)}Z`} />
      ))}
    </g>,
  ],
  points: [
    <path key="g" d={plot(valley)} />,
    <g key="d">
      {[0.95, 0.72, 0.501].map((second, n) => (
        <path key={second} d={straight(valley, 0.5, second, 0.24, 1)} opacity={0.35 + n * 0.3} />
      ))}
      <Dot on={valley} u={0.5} />
    </g>,
  ],
  peak: [<path key="g" d={plot(hill)} />, <g key="d"><path d={`M${at(0.24, 0.88)}L${at(0.76, 0.88)}`} /><Dot on={hill} u={0.5} /></g>],
  climb: [<path key="g" d={plot(growing)} />, <g key="d"><path d={straight(growing, 0.75, 0.751, 0.5, 1)} /><Dot on={growing} u={0.75} /></g>],
  waves: [<path key="g" d={plot(wave)} />, <path key="d" d={plot(otherWave)} />],
  vase: [
    <g key="g">
      <path d={plot((u) => 0.5 + 0.46 * Math.sqrt(u), 0, 0.9)} />
      <path d={plot((u) => 0.5 - 0.46 * Math.sqrt(u), 0, 0.9)} />
      <path d={`M${at(0, 0.5)}L${at(1, 0.5)}`} strokeDasharray="3 4" strokeWidth="1.2" />
    </g>,
    <ellipse key="d" cx={EDGE + 0.9 * (WIDTH - EDGE * 2)} cy={HEIGHT / 2} rx="7" ry={0.436 * (HEIGHT - EDGE * 2)} fill="currentColor" fillOpacity="0.25" />,
  ],
}

function Sketch({ name, className = '' }: { name: SketchName; className?: string }) {
  const [graph, extra] = SKETCHES[name]
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={`M${at(0, 1)}L${at(0, 0)}L${at(1, 0)}`} strokeWidth="1.2" opacity="0.55" />
      {graph}
      <g>{extra}</g>
    </svg>
  )
}

/* ---------- Sticky notes ---------- */

const PAPER = {
  yellow: 'bg-yellow-100 text-amber-600',
  blue: 'bg-blue-100 text-blue-600',
  green: 'bg-green-100 text-emerald-600',
  purple: 'bg-purple-100 text-violet-600',
  pink: 'bg-pink-100 text-pink-600',
  orange: 'bg-orange-100 text-orange-600',
}

export interface Note {
  paper: keyof typeof PAPER
  sketch: SketchName
  formula: FormulaName
}

export function StickyNote({ note: { paper, sketch, formula }, label, className = '' }: { note: Note; label?: string; className?: string }) {
  return (
    <div className={`h-36 w-36 ${className}`} style={{ filter: 'drop-shadow(0 10px 12px rgba(15,23,42,0.18)) drop-shadow(0 2px 3px rgba(15,23,42,0.12))' }}>
      <div className={`flex h-full w-full flex-col p-3 ${PAPER[paper]}`} style={{ clipPath: 'polygon(0 0, 100% 0, 100% 86%, 86% 100%, 0 100%)' }}>
        {label && <span className="text-xs font-semibold text-slate-800">{label}</span>}
        <Sketch name={sketch} className="min-h-0 w-full flex-1 [&>*:not(:last-child)]:stroke-slate-600" />
        <span aria-hidden="true" className="mt-1 flex h-9 items-center justify-center pr-1 text-[14px] text-slate-800">
          <Maths>{FORMULAS[formula]}</Maths>
        </span>
      </div>
      {/* The corner that curls up */}
      <span aria-hidden="true" className="absolute bottom-0 right-0 h-[14%] w-[14%] bg-slate-900/15" style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }} />
    </div>
  )
}

/* ---------- Behind the page ---------- */

/** A formula or a sketch, faint enough to sit behind a page. `className` places it. */
export function Faint({ formula, sketch, className = '' }: { formula?: FormulaName; sketch?: SketchName; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute hidden select-none text-3xl text-slate-400/60 lg:block ${className}`}>
      {formula && <Maths>{FORMULAS[formula]}</Maths>}
      {sketch && <Sketch name={sketch} className="h-20 w-36" />}
    </div>
  )
}

const lines = (angle: number, gap: number) =>
  `repeating-linear-gradient(${angle}deg, transparent, transparent ${gap}px, rgba(71,85,105,0.15) ${gap}px, rgba(71,85,105,0.15) ${gap * 2}px)`

/** The paper the public pages are printed on: soft light, squares and faint diagonal lines. */
export function Backdrop({ children }: { children?: React.ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(148,163,184,0.15),transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(100,116,139,0.12),transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(71,85,105,0.08),transparent_70%)]" />
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage: 'linear-gradient(rgba(71,85,105,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(71,85,105,0.15) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
      <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: lines(45, 10) }} />
      <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: lines(-45, 15) }} />
      {children}
    </div>
  )
}
