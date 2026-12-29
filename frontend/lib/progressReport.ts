/** What the class analytics page shows, and the spreadsheet made from it. */

export interface ProgressTotals {
  total_activities: number
  completed_activities: number
  average_score: number
  last_activity_date?: string | null
  // Missing until the backend is updated
  started_activities?: number
  scored_activities?: number
  active_seconds?: number | null
  average_active_seconds?: number | null
}

export interface StudentPerformance extends ProgressTotals {
  student_id: string
  name: string
  email?: string
}

export interface LessonPerformance extends ProgressTotals {
  activity_id: string
  title: string
}

export interface ProgressRecord {
  student_id: string
  activity_id: string
  status: string
  score: number | null
  started_at: string | null
  completed_at: string | null
  last_activity_at: string | null
  active_seconds: number | null
  messages_sent: number | null
}

export interface ClassProgress {
  metrics?: {
    total_students?: number
    active_students?: number
    total_activities_assigned?: number
    completed_activities?: number
    average_score?: number
  }
  student_performance?: StudentPerformance[]
  lessons?: LessonPerformance[]
  records?: ProgressRecord[]
}

const STATUS: Record<string, string> = { assigned: 'Not started', in_progress: 'In progress', completed: 'Finished' }

export const statusLabel = (status: string) => STATUS[status] ?? status

/** 45 seconds is "< 1 min", 4000 seconds is "1 h 7 min". Time that was never recorded is a dash. */
export function formatTime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '—'
  const minutes = Math.round(seconds / 60)
  if (minutes < 1) return seconds > 0 ? '< 1 min' : '0 min'
  if (minutes < 60) return `${minutes} min`
  return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`
}

export const hasScore = ({ scored_activities, average_score }: ProgressTotals) =>
  scored_activities === undefined ? average_score > 0 : scored_activities > 0

const two = (number: number) => String(number).padStart(2, '0')
const day = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`

/** Local time, in a form spreadsheets recognise as a date. */
const spreadsheetTime = (value: string | null) => {
  if (!value) return ''
  const date = new Date(value)
  return isNaN(date.getTime()) ? '' : `${day(date)} ${two(date.getHours())}:${two(date.getMinutes())}`
}

function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') return String(value)
  // Students choose their own names. Spreadsheets run text that starts like this as a formula.
  const safe = /^\s*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const HEADINGS = [
  'Student', 'Email', 'Lesson', 'Status', 'Score (%)', 'Active minutes', 'Messages sent', 'Started', 'Finished', 'Last activity'
]

/** One line for each student in each lesson. Students without lessons still get a line, so the class is complete. */
export function progressCsv({ student_performance = [], lessons = [], records = [] }: ClassProgress): string {
  const students = [...student_performance].sort((a, b) => a.name.localeCompare(b.name))
  const lines = students.flatMap(({ student_id, name, email }) => {
    const theirs = lessons.flatMap(lesson =>
      records
        .filter(record => record.student_id === student_id && record.activity_id === lesson.activity_id)
        .map(record => [
          name, email, lesson.title, statusLabel(record.status), record.score,
          record.active_seconds === null ? null : Math.round(record.active_seconds / 6) / 10,
          record.messages_sent, spreadsheetTime(record.started_at), spreadsheetTime(record.completed_at), spreadsheetTime(record.last_activity_at)
        ])
    )
    return theirs.length ? theirs : [[name, email, '', 'No lessons yet', null, null, null, '', '', '']]
  })
  return [HEADINGS, ...lines].map(line => line.map(cell).join(',')).join('\r\n') + '\r\n'
}

export function downloadProgress(progress: ClassProgress, className: string) {
  const name = className.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'class'
  // The mark at the start tells Excel the file is UTF-8, so accented names survive
  const url = URL.createObjectURL(new Blob(['\uFEFF' + progressCsv(progress)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}-progress-${day(new Date())}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
