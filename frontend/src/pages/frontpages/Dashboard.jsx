import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AiAlternativeBox from '../../components/AiAlternativeBox.jsx'
import undikshaLogo from '../../assets/logos/undiksha.png'
import RoomCard from '../../components/RoomCard.jsx'
import { api } from '../../utils/api.js'
import { layoutTypes } from '../../utils/constants.js'
import { usePageSeo } from '../../utils/usePageSeo.js'

const PAGE_SIZE = 9 // 3 kolom x 3 baris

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

function Pagination({ page, totalPages, onChange }) {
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

export default function Dashboard() {
  const [rooms, setRooms] = useState([])
  const [faculties, setFaculties] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const [query, setQuery] = useState('')
  const [facultyId, setFacultyId] = useState('all')
  const [categoryId, setCategoryId] = useState('all')

  useEffect(() => {
    let active = true

    Promise.all([
      api.get('/api/rooms', { params: { per_page: 1000 } }),
      api.get('/api/faculties'),
      api.get('/api/categories'),
    ])
      .then(([roomsRes, facultiesRes, categoriesRes]) => {
        if (!active) return
        const unwrap = (res) => (Array.isArray(res.data) ? res.data : (res.data?.data ?? []))
        setRooms(unwrap(roomsRes))
        setFaculties(unwrap(facultiesRes))
        setCategories(unwrap(categoriesRes))
      })
      .catch(() => {
        if (!active) return
        setLoadError(true)
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const floors = useMemo(
    () =>
      [...new Set(rooms.map((room) => room.floor).filter((f) => f !== null && f !== undefined))].sort(
        (a, b) => a - b,
      ),
    [rooms],
  )

  // Lantai dan tata letak disimpan di URL: ?floor=1&layout_type=teater
  const [searchParams, setSearchParams] = useSearchParams()
  const floorParam = searchParams.get('floor')
  const layoutParam = searchParams.get('layout_type')
  const floor = floors.includes(Number(floorParam)) ? floorParam : 'all'
  const layoutType = layoutTypes.some((l) => l.value === layoutParam) ? layoutParam : 'all'

  const setParam = (key, value) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === 'all') next.delete(key)
        else next.set(key, value)
        if (key !== 'page') next.delete('page') // filter berubah, kembali ke halaman 1
        return next
      },
      { replace: true },
    )
  }

  // Filter yang disimpan di state biasa juga harus mengembalikan ke halaman 1.
  const applyFilter = (setter, value) => {
    setter(value)
    setParam('page', 'all')
  }

  // Hasil sebelum filter kategori, dipakai juga untuk menghitung jumlah per kategori.
  const baseResults = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rooms.filter((room) => {
      if (facultyId !== 'all' && room.faculty_id !== Number(facultyId)) return false
      if (floor !== 'all' && room.floor !== Number(floor)) return false
      if (layoutType !== 'all' && room.layout_type !== layoutType) return false
      if (!q) return true
      return [room.name, room.faculty?.name, room.faculty?.code, room.faculty?.building]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [rooms, query, facultyId, floor, layoutType])

  const results = useMemo(
    () =>
      categoryId === 'all'
        ? baseResults
        : baseResults.filter((room) => room.category_id === Number(categoryId)),
    [baseResults, categoryId],
  )

  const listRef = useRef(null)
  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE))
  const pageParam = Number(searchParams.get('page'))
  const page = Number.isInteger(pageParam) && pageParam >= 1 ? Math.min(pageParam, totalPages) : 1
  const pagedResults = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const firstItem = results.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const lastItem = Math.min(page * PAGE_SIZE, results.length)

  const goToPage = (nextPage) => {
    setParam('page', nextPage === 1 ? 'all' : String(nextPage))
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    listRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  }

  const countByCategory = useMemo(() => {
    const counts = {}
    baseResults.forEach((room) => {
      counts[room.category_id] = (counts[room.category_id] ?? 0) + 1
    })
    return counts
  }, [baseResults])

  const hasFilter =
    query !== '' ||
    facultyId !== 'all' ||
    categoryId !== 'all' ||
    floor !== 'all' ||
    layoutType !== 'all'

  const resetFilters = () => {
    setQuery('')
    setFacultyId('all')
    setCategoryId('all')
    setSearchParams({}, { replace: true })
  }

  // Semua ruangan yang cocok sedang tidak tersedia: tawarkan rekomendasi pengganti.
  const unavailableMatch =
    hasFilter && results.length > 0 && results.every((room) => room.status !== 'available')
      ? results[0]
      : null

  const activeFacultyName =
    facultyId === 'all'
      ? null
      : faculties.find((f) => String(f.faculty_id) === String(facultyId))?.name
  const activeCategoryName =
    categoryId === 'all'
      ? null
      : categories.find((c) => String(c.category_id) === String(categoryId))?.category

  const seoTitle = query.trim()
    ? `Cari "${query.trim()}"`
    : [activeCategoryName, activeFacultyName].filter(Boolean).join(' - ') || 'Daftar Ruangan'

  const seoDescription = hasFilter
    ? `Menampilkan ${results.length} ruangan${activeFacultyName ? ` di ${activeFacultyName}` : ''}${activeCategoryName ? ` kategori ${activeCategoryName}` : ''} yang dapat dipinjam di Undiksha.`
    : 'Telusuri laboratorium, ruang kelas, ruang rapat, dan aula dari 8 fakultas Undiksha untuk pengajuan peminjaman ruangan.'

  usePageSeo({ title: seoTitle, description: seoDescription })

  const chipClass = (active) =>
    [
      'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
      active
        ? 'border-brand-800 bg-brand-800 text-white'
        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400',
    ].join(' ')

  return (
    <>
      {/* Hero + pencarian */}
      <section className="relative overflow-hidden border-b-4 border-accent-500 bg-brand-800 text-white">
        <img
          src={undikshaLogo}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 top-1/2 hidden size-56 -translate-y-1/2 lg:block xl:right-20"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <h1 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Pilih ruangan untuk kegiatanmu
          </h1>
          <p className="mt-3 max-w-xl text-base text-brand-100">
            Telusuri laboratorium, ruang kelas, ruang rapat, dan aula dari seluruh fakultas, lalu
            kumpulkan yang kamu butuhkan dalam satu daftar booking.
          </p>

          <div className="mt-6 max-w-2xl">
            <label htmlFor="cari" className="sr-only">
              Cari ruangan
            </label>
            <input
              id="cari"
              type="search"
              value={query}
              onChange={(e) => applyFilter(setQuery, e.target.value)}
              placeholder="Cari nama ruangan, fakultas, atau gedung"
              className="w-full rounded-xl bg-white px-5 py-4 text-base text-slate-900 shadow-lg shadow-black/10 placeholder:text-slate-400"
            />
          </div>
        </div>
      </section>

      {/* Filter fakultas dan kategori */}
      <section aria-label="Filter ruangan" className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="fakultas" className="mb-1.5 block text-sm font-semibold">
              Fakultas
            </label>
            <select
              id="fakultas"
              value={facultyId}
              onChange={(e) => applyFilter(setFacultyId, e.target.value)}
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
              onChange={(e) => setParam('floor', e.target.value)}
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
              onChange={(e) => setParam('layout_type', e.target.value)}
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
              onClick={() => applyFilter(setCategoryId, 'all')}
              className={chipClass(categoryId === 'all')}
            >
              Semua
              <span className="tabular-nums opacity-70">{baseResults.length}</span>
            </button>
            {categories.map((c) => (
              <button
                key={c.category_id}
                type="button"
                aria-pressed={categoryId === String(c.category_id)}
                onClick={() => applyFilter(setCategoryId, String(c.category_id))}
                className={chipClass(categoryId === String(c.category_id))}
              >
                {c.category}
                <span className="tabular-nums opacity-70">
                  {countByCategory[c.category_id] ?? 0}
                </span>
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
            dari {results.length} ruangan
          </p>
          {hasFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-sm font-semibold text-brand-800 underline-offset-4 hover:underline"
            >
              Reset filter
            </button>
          )}
        </div>
      </section>

      {/* Daftar ruangan */}
      <section
        ref={listRef}
        aria-label="Daftar ruangan"
        className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-16 pt-6 sm:px-6 lg:px-8"
      >
        {unavailableMatch && (
          <AiAlternativeBox key={unavailableMatch.room_id} room={unavailableMatch} />
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-600">
            Memuat daftar ruangan...
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-6 py-16 text-center">
            <h2 className="text-xl font-bold text-rose-900">Gagal memuat data ruangan</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-rose-700">
              Pastikan server backend Laravel berjalan di alamat API yang benar, lalu muat ulang
              halaman.
            </p>
          </div>
        ) : results.length > 0 ? (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {pagedResults.map((room) => (
                <RoomCard key={room.room_id} room={room} />
              ))}
            </div>
            <Pagination page={page} totalPages={totalPages} onChange={goToPage} />
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <h2 className="text-xl font-bold">Tidak ada ruangan yang cocok</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Coba kata kunci lain, atau pilih fakultas dan kategori yang berbeda.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 rounded-lg bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
            >
              Reset filter
            </button>
          </div>
        )}
      </section>
    </>
  )
}
