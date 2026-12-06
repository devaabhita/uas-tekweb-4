// Nomor halaman yang ditampilkan, dengan "..." kalau halamannya banyak.
function getPageItems(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const items = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) items.push('gap-start')
  for (let i = start; i <= end; i++) items.push(i)
  if (end < total - 1) items.push('gap-end')
  items.push(total)
  return items
}

export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null

  const base =
    'inline-flex h-10 min-w-10 items-center justify-center rounded-lg border px-3 text-sm font-semibold transition-colors'
  const idle = 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
  const arrow = `${base} ${idle} disabled:cursor-not-allowed disabled:opacity-40`

  return (
    <nav
      aria-label="Navigasi halaman"
      className="mt-8 flex flex-wrap items-center justify-center gap-2"
    >
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label="Halaman sebelumnya"
        className={arrow}
      >
        <span className="hidden sm:inline">Sebelumnya</span>
        <span aria-hidden="true" className="sm:hidden">
          ‹
        </span>
      </button>

      {getPageItems(page, totalPages).map((item) =>
        typeof item === 'string' ? (
          <span key={item} aria-hidden="true" className="px-1 text-slate-400">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-label={`Halaman ${item}`}
            aria-current={item === page ? 'page' : undefined}
            className={`${base} ${item === page ? 'border-brand-800 bg-brand-800 text-white' : idle}`}
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page === totalPages}
        aria-label="Halaman berikutnya"
        className={arrow}
      >
        <span className="hidden sm:inline">Berikutnya</span>
        <span aria-hidden="true" className="sm:hidden">
          ›
        </span>
      </button>
    </nav>
  )
}
