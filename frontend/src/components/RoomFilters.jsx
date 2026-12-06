import { layoutTypes } from '../utils/constants.js'

const chipClass = (active) =>
  [
    'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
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
    <section aria-label="Filter ruangan" className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="fakultas" className="mb-1.5 block text-sm font-semibold">
            Fakultas
          </label>
          <select
            id="fakultas"
            value={facultyId}
            onChange={(e) => onFacultyChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium"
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
          <label htmlFor="lantai" className="mb-1.5 block text-sm font-semibold">
            Lantai
          </label>
          <select
            id="lantai"
            value={floor}
            onChange={(e) => onFloorChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium"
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
          <label htmlFor="tata-letak" className="mb-1.5 block text-sm font-semibold">
            Tipe tata letak
          </label>
          <select
            id="tata-letak"
            value={layoutType}
            onChange={(e) => onLayoutChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium"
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

      <div className="mt-5">
        <p id="label-kategori" className="mb-1.5 text-sm font-semibold">
          Kategori
        </p>
        <div role="group" aria-labelledby="label-kategori" className="flex flex-wrap gap-2">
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

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <p className="text-sm text-slate-600" aria-live="polite">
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
            className="text-sm font-semibold text-brand-800 underline-offset-4 hover:underline"
          >
            Reset filter
          </button>
        )}
      </div>
    </section>
  )
}
