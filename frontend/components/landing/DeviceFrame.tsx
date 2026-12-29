/**
 * The device a demo runs on, drawn in CSS: a phone on small screens, and a
 * laptop from the `sm` breakpoint up. The screen keeps its shape whatever is on
 * it, so content has to fit the screen instead of stretching the device.
 */
export default function DeviceFrame({
  children,
  maxWidth = 640,
}: {
  children: React.ReactNode
  maxWidth?: number
}) {
  return (
    <div className="mx-auto w-full" style={{ maxWidth }}>
      {/* The body of the phone, or the lid of the laptop */}
      <div className="relative mx-auto w-full max-w-[300px] rounded-[42px] bg-slate-900 p-[9px] shadow-2xl ring-1 ring-inset ring-slate-600 sm:mx-[5%] sm:w-auto sm:max-w-none sm:rounded-b-none sm:rounded-t-[18px] sm:px-[1.5%] sm:pb-[1.8%] sm:pt-[2.4%] sm:shadow-xl sm:ring-slate-700">
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-[1.1%] hidden h-1 w-1 -translate-x-1/2 rounded-full bg-slate-500 sm:block"
        />
        <div className="relative aspect-[282/582] overflow-hidden rounded-[33px] bg-white sm:aspect-[16/10] sm:rounded-md">
          <PhoneStatusBar />
          <div className="absolute inset-x-0 bottom-4 top-8 sm:inset-0">{children}</div>
          <span aria-hidden="true" className="absolute bottom-[6px] left-1/2 h-1 w-24 -translate-x-1/2 rounded-full bg-slate-900 sm:hidden" />
        </div>
      </div>

      {/* The laptop's hinge, keyboard deck and shadow */}
      <div aria-hidden="true" className="hidden sm:block">
        <div className="mx-[7%] h-[3px] bg-slate-950" />
        <div className="relative h-[15px] rounded-b-[16px] rounded-t-[3px] bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400">
          <div className="absolute left-1/2 top-0 h-[45%] w-[15%] -translate-x-1/2 rounded-b-md bg-slate-400 shadow-inner" />
        </div>
        <div className="mx-[4%] -mt-1 h-3 rounded-[50%] bg-slate-900/30 blur-md" />
      </div>
    </div>
  )
}

function PhoneStatusBar() {
  return (
    <div aria-hidden="true" className="flex h-8 items-center justify-between pl-7 pr-6 text-[11px] font-semibold text-slate-900 sm:hidden">
      9:41
      <span className="absolute left-1/2 top-[7px] h-[19px] w-[66px] -translate-x-1/2 rounded-full bg-slate-900" />
      <span className="flex items-center gap-1">
        <svg viewBox="0 0 14 10" className="h-2.5 w-3.5" fill="currentColor">
          <rect x="0" y="6" width="2.5" height="4" rx="0.8" />
          <rect x="3.8" y="4" width="2.5" height="6" rx="0.8" />
          <rect x="7.6" y="2" width="2.5" height="8" rx="0.8" />
          <rect x="11.4" y="0" width="2.5" height="10" rx="0.8" />
        </svg>
        <svg viewBox="0 0 20 10" className="h-2.5 w-5">
          <rect x="0.5" y="0.5" width="16" height="9" rx="2.5" fill="none" stroke="currentColor" />
          <rect x="2" y="2" width="11" height="6" rx="1.2" fill="currentColor" />
          <rect x="17.6" y="3.2" width="1.4" height="3.6" rx="0.7" fill="currentColor" />
        </svg>
      </span>
    </div>
  )
}
