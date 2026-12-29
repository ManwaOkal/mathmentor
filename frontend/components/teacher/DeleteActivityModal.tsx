'use client'

import { AlertTriangle, X, Loader2 } from 'lucide-react'

/** How many students have the activity, and how many of them have started it. */
export interface StudentWork {
  assigned: number
  started: number
}

interface DeleteActivityModalProps {
  isOpen: boolean
  activityTitle: string
  /** Empty while we are still finding out */
  work: StudentWork | null
  problem: string | null
  isDeleting?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function DeleteActivityModal({
  isOpen,
  activityTitle,
  work,
  problem,
  isDeleting = false,
  onConfirm,
  onCancel
}: DeleteActivityModalProps) {
  if (!isOpen) return null

  const warning = !work
    ? 'Any work students have done on it will be deleted too.'
    : work.started
      ? `${work.started} ${work.started === 1 ? 'student has' : 'students have'} started or finished this activity. Their work on it will be deleted too.`
      : work.assigned
        ? `${work.assigned} ${work.assigned === 1 ? 'student has' : 'students have'} this activity but ${work.assigned === 1 ? 'hasn’t' : 'haven’t'} started it. It will disappear from their list.`
        : null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900">Delete Activity</h3>
          </div>
          <button
            onClick={onCancel}
            className="text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <p className="text-sm text-slate-600 mb-4">
            Are you sure you want to delete <span className="font-semibold text-slate-900">"{activityTitle}"</span>?
          </p>

          {warning && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <p className="text-sm text-amber-900">{warning}</p>
            </div>
          )}
          {problem && <p role="alert" className="text-sm font-medium text-red-700 mb-4">{problem}</p>}

          <p className="text-xs text-slate-500">
            This action cannot be undone.
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-slate-200">
          <button
            onClick={onCancel}
            disabled={isDeleting}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              'Delete Activity'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

