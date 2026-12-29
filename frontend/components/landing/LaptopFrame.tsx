/**
 * A laptop drawn in CSS. The screen keeps a landscape shape whatever is on it,
 * so content has to fit the screen instead of stretching the laptop.
 */
export default function LaptopFrame({
  children,
  maxWidth = 640,
}: {
  children: React.ReactNode
  maxWidth?: number
}) {
  return (
    <div className="mx-auto w-full" style={{ maxWidth }}>
      {/* Lid */}
      <div className="relative mx-[5%] rounded-t-[10px] bg-slate-900 px-[1.5%] pb-[1.8%] pt-[2.4%] shadow-xl ring-1 ring-inset ring-slate-700 sm:rounded-t-[18px]">
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-[1.1%] h-[3px] w-[3px] -translate-x-1/2 rounded-full bg-slate-500 sm:h-1 sm:w-1"
        />
        <div className="relative aspect-[4/3] overflow-hidden rounded-[3px] bg-white sm:aspect-[16/10] sm:rounded-md">
          <div className="absolute inset-0">{children}</div>
        </div>
      </div>

      {/* Hinge, keyboard deck and shadow */}
      <div aria-hidden="true">
        <div className="mx-[7%] h-[3px] bg-slate-950" />
        <div className="relative h-[9px] rounded-b-[9px] rounded-t-[2px] bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 sm:h-[15px] sm:rounded-b-[16px] sm:rounded-t-[3px]">
          <div className="absolute left-1/2 top-0 h-[45%] w-[15%] -translate-x-1/2 rounded-b-md bg-slate-400 shadow-inner" />
        </div>
        <div className="mx-[4%] -mt-1 h-3 rounded-[50%] bg-slate-900/30 blur-md" />
      </div>
    </div>
  )
}
