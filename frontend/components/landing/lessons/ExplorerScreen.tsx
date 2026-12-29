'use client'

import { ArrowLeft, Brain } from 'lucide-react'
import { pressable, Screen } from '../demoUi'

interface ExplorerScreenProps {
  label: string
  onClose: () => void
  /** What to look at, chosen in the top bar */
  options: { id: string; label: React.ReactNode }[]
  chosen: string
  onChoose: (id: string) => void
  /** Up to three results, worked out as the visitor plays */
  results: [label: string, value: string][]
  comment: string
  children: React.ReactNode
}

/** The page around something a visitor can play with. */
export default function ExplorerScreen({ label, onClose, options, chosen, onChoose, results, comment, children }: ExplorerScreenProps) {
  return (
    <Screen label={label}>
      <div className="flex h-10 flex-shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 text-[12px] sm:h-9 sm:px-3.5 sm:text-xs">
        <button type="button" onClick={onClose} className={`${pressable} -m-1 flex items-center gap-1.5 rounded p-1 font-medium text-slate-700 hover:bg-slate-100`}>
          <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span>Back<span className="hidden sm:inline"> to the lesson</span></span>
        </button>
        <div role="group" aria-label="What to look at" className="flex items-center gap-1">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onChoose(option.id)}
              aria-pressed={option.id === chosen}
              className={`${pressable} h-7 whitespace-nowrap rounded border px-2 text-[11px] font-medium sm:h-6 ${
                option.id === chosen ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 bg-white p-3 sm:gap-2 sm:px-4 sm:py-3">
        {children}
        <div className="grid grid-cols-3 gap-2 text-center">
          {results.map(([name, value]) => (
            <div key={name} className="flex flex-col justify-between gap-1 rounded-md border border-slate-200 bg-slate-50 px-1 py-1.5 sm:gap-0 sm:py-1">
              <div className="text-[11px] leading-tight sm:truncate sm:text-[10px] sm:leading-normal">{name}</div>
              <div className="text-xs font-bold tabular-nums text-slate-900 sm:text-sm">{value}</div>
            </div>
          ))}
        </div>
        <p aria-live="polite" className="flex min-h-[4.2em] items-center gap-1.5 text-[12px] leading-[1.4] text-slate-800 sm:min-h-[2.8em] sm:gap-2 sm:text-[11px]">
          <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 sm:h-5 sm:w-5">
            <Brain className="h-2.5 w-2.5 text-white sm:h-3 sm:w-3" aria-hidden="true" />
          </span>
          {comment}
        </p>
      </div>
    </Screen>
  )
}

export function Slider({ name, value, ...range }: { name: string; value: number } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex items-center gap-2 text-[12px] font-medium text-slate-900 sm:gap-3 sm:text-[11px]">
      <span className="w-[72px] tabular-nums sm:w-[78px]">{name}</span>
      <input type="range" value={value} className="h-4 min-w-0 flex-1 cursor-pointer accent-blue-600" {...range} />
    </label>
  )
}
