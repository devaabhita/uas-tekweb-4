import { XIcon } from '../Icons.jsx'

export default function FeedbackBanner({ feedback, onClose }) {
  if (!feedback) return null

  return (
    <div
      role="status"
      className={[
        'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium',
        feedback.type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-rose-200 bg-rose-50 text-rose-800',
      ].join(' ')}
    >
      <span>{feedback.text}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup notifikasi"
        className="rounded-md p-1 hover:bg-black/5"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  )
}
