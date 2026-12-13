import { layoutTypes } from '../utils/constants.js'

const chipClass = (active) =>
  [
    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors sm:gap-2 sm:px-4 sm:py-2 sm:text-sm',
    active
      ? 'border-brand-800 bg-brand-800 text-white'
      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400',
  ].join(' ')

export default function RoomFilters({
  faculties,
  floors,
  categories,
  facultyId,
  floor,
  layoutType,
  categoryId,
  baseCount,
  countByCategory,
  firstItem,
  lastItem,
  totalResults,
  hasFilter,
  onFacultyChange,
  onFloorChange,
  onLayoutChange,
  onCategoryChange,
  onReset,
}) {
  return (
    <section aria-label="Filter ruangan" className="mx-auto max-w-7xl px-3 pt-3 sm:px-6 sm:pt-8 lg:px-8">
      <div className="grid grid-cols-3 gap-1.5 sm:gap-4">
        <div>
          <label htmlFor="fakultas" className="mb-0.5 block text-[11px] font-semibold sm:mb-1.5 sm:text-sm">
            Fakultas
          </label>
          <select
            id="fakultas"
            value={facultyId}
            onChange={(e) => onFacultyChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-medium sm:px-3 sm:py-2.5 sm:text-sm"
          >
            <option value="all">Semua fakultas</option>
            {faculties.map((f) => (
              <option key={f.faculty_id} value={f.faculty_id}>
                {f.code} - {f.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="lantai" className="mb-0.5 block text-[11px] font-semibold sm:mb-1.5 sm:text-sm">
            Lantai
          </label>
          <select
            id="lantai"
            value={floor}
            onChange={(e) => onFloorChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-medium sm:px-3 sm:py-2.5 sm:text-sm"
          >
            <option value="all">Semua lantai</option>
            {floors.map((f) => (
              <option key={f} value={f}>
                Lantai {f}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tata-letak" className="mb-0.5 block text-[11px] font-semibold sm:mb-1.5 sm:text-sm">
            Tata letak
          </label>
          <select
            id="tata-letak"
            value={layoutType}
            onChange={(e) => onLayoutChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-medium sm:px-3 sm:py-2.5 sm:text-sm"
          >
            <option value="all">Semua tata letak</option>
            {layoutTypes.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-2.5 sm:mt-5">
        <p id="label-kategori" className="sr-only sm:not-sr-only sm:mb-1.5 sm:text-sm sm:font-semibold">
          Kategori
        </p>
        <div
          role="group"
          aria-labelledby="label-kategori"
          className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:pb-0"
        >
          <button
            type="button"
            aria-pressed={categoryId === 'all'}
            onClick={() => onCategoryChange('all')}
            className={chipClass(categoryId === 'all')}
          >
            Semua
            <span className="tabular-nums opacity-70">{baseCount}</span>
          </button>
          {categories.map((c) => (
            <button
              key={c.category_id}
              type="button"
              aria-pressed={categoryId === String(c.category_id)}
              onClick={() => onCategoryChange(String(c.category_id))}
              className={chipClass(categoryId === String(c.category_id))}
            >
              {c.category}
              <span className="tabular-nums opacity-70">{countByCategory[c.category_id] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 sm:mt-6 sm:gap-3 sm:pt-4">
        <p className="text-[11px] text-slate-600 sm:text-sm" aria-live="polite">
          Menampilkan{' '}
          <strong className="text-slate-900">
            {firstItem}–{lastItem}
          </strong>{' '}
          dari {totalResults} ruangan
        </p>
        {hasFilter && (
          <button
            type="button"
            onClick={onReset}
            className="py-1 text-xs font-semibold text-brand-800 underline-offset-4 hover:underline sm:py-0 sm:text-sm"
          >
            Reset filter
          </button>
        )}
      </div>
    </section>
  )
}
