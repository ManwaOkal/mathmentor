import { CloudOff, RotateCw } from 'lucide-react'

/** Shown in place of a list that could not be loaded, so it is never mistaken for an empty one. */
export default function CannotReach({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center sm:py-14">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50">
        <CloudOff className="h-7 w-7 text-amber-600" />
      </div>
      <h3 className="mb-2 text-lg font-semibold text-slate-900">Can&rsquo;t reach MathMentor</h3>
      <p className="mx-auto mb-6 max-w-sm text-sm text-slate-600 sm:text-base">
        Your {what} are safe. Check your internet connection, or try again in a moment.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-slate-800"
      >
        <RotateCw className="h-4 w-4" />
        Try Again
      </button>
    </div>
  )
}
