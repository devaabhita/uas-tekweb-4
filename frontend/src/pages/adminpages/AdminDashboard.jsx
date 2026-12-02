import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { API_URL, api } from '../../utils/api.js'
import { defaultFacultyTheme, facultyLogos, facultyTheme } from '../../utils/constants.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)
const unwrap = (res) => (Array.isArray(res.data) ? res.data : (res.data?.data ?? []))

export default function AdminDashboard() {
  const outlet = useOutletContext() || {}
  const role = outlet.role || localStorage.getItem('role') || ''
  const faculty = outlet.faculty ?? (() => {
    try {
      return JSON.parse(localStorage.getItem('faculty') || 'null')
    } catch {
      return null
    }
  })()

  const isRektorat = role === 'rektorat'

  const [rooms, setRooms] = useState([])
  const [faculties, setFaculties] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    Promise.all([
      api.get(apiPath('/rooms')),
      api.get(apiPath('/faculties')),
      api.get(apiPath('/categories')),
    ])
      .then(([roomsRes, facultiesRes, categoriesRes]) => {
        if (!active) return
        setRooms(unwrap(roomsRes))
        setFaculties(unwrap(facultiesRes))
        setCategories(unwrap(categoriesRes))
      })
      .catch(() => {
        if (!active) return
        setError('Gagal memuat ringkasan data dari server.')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const scopedRooms = useMemo(() => {
    if (isRektorat) return rooms
    const myFacultyId = faculty?.faculty_id ?? faculty?.id
    if (!myFacultyId) return []
    return rooms.filter((r) => Number(r.faculty_id ?? r.faculty?.faculty_id) === Number(myFacultyId))
  }, [rooms, isRektorat, faculty])

  const stats = useMemo(() => {
    const total = scopedRooms.length
    const available = scopedRooms.filter((r) => r.status === 'available' || r.status === 'tersedia').length
    const unavailable = total - available
    const totalCapacity = scopedRooms.reduce((sum, r) => sum + (Number(r.capacity) || 0), 0)
    return { total, available, unavailable, totalCapacity }
  }, [scopedRooms])

  const facultySummary = useMemo(() => {
    return faculties.map((fac) => {
      const fid = fac.faculty_id ?? fac.id
      const facRooms = rooms.filter((r) => Number(r.faculty_id ?? r.faculty?.faculty_id) === Number(fid))
      const availableCount = facRooms.filter((r) => r.status === 'available' || r.status === 'tersedia').length
      return {
        ...fac,
        fid,
        totalRooms: facRooms.length,
        availableRooms: availableCount,
      }
    })
  }, [faculties, rooms])

  const categorySummary = useMemo(() => {
    return categories.map((cat) => {
      const cid = cat.category_id ?? cat.id
      const count = scopedRooms.filter((r) => Number(r.category_id ?? r.category?.category_id) === Number(cid)).length
      return {
        id: cid,
        name: cat.category ?? cat.name,
        count,
      }
    })
  }, [categories, scopedRooms])

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header sambutan */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-900">
              {isRektorat ? 'Monitoring Lintas 8 Fakultas' : `Gedung ${faculty?.building ?? faculty?.code ?? 'Fakultas'}`}
            </span>
            <h1 className="mt-2 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              {isRektorat ? 'Dashboard Rektorat' : `Dashboard Admin ${faculty?.code ?? 'Fakultas'}`}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {isRektorat
                ? 'Pantau ketersediaan seluruh ruangan kampus dan kelola master data fakultas.'
                : `Kelola daftar ruangan dan status ketersediaan di ${faculty?.name ?? 'fakultas Anda'}.`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/admin/rooms"
              className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-900"
            >
              Kelola Ruangan
            </Link>
            {isRektorat && (
              <Link
                to="/admin/faculties"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Kelola 8 Fakultas
              </Link>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Kartu Statistik */}
      <section aria-label="Ringkasan statistik" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Ruangan</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {isRektorat ? 'Tersebar di seluruh gedung' : (faculty?.building ?? 'Gedung fakultas')}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Tersedia</p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-700 tabular-nums">
            {loading ? '—' : stats.available}
          </p>
          <p className="mt-1 text-xs text-slate-500">Siap diajukan peminjaman</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">Tidak Tersedia</p>
          <p className="mt-2 font-display text-3xl font-bold text-rose-700 tabular-nums">
            {loading ? '—' : stats.unavailable}
          </p>
          <p className="mt-1 text-xs text-slate-500">Sedang dipakai / pemeliharaan</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-800">
            {isRektorat ? 'Total Fakultas' : 'Total Kapasitas'}
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-brand-800 tabular-nums">
            {loading ? '—' : isRektorat ? faculties.length : stats.totalCapacity}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {isRektorat ? `Total tampung ${stats.totalCapacity} orang` : 'Kursi akumulatif di gedung'}
          </p>
        </div>
      </section>

      {/* Kategori & Monitoring */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Breakdown Kategori */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">Per Kategori</h2>
          <p className="mt-1 text-xs text-slate-500">Distribusi ruangan berdasarkan fungsi.</p>
          <div className="mt-4 space-y-3">
            {loading ? (
              <p className="text-sm text-slate-500">Memuat...</p>
            ) : categorySummary.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada data kategori.</p>
            ) : (
              categorySummary.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                  <span className="text-sm font-semibold text-slate-700">{item.name}</span>
                  <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-900 tabular-nums">
                    {item.count} ruang
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Monitoring 8 Fakultas (Rektorat) atau Daftar Ruangan Gedung (Admin Fakultas) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {isRektorat ? 'Monitoring 8 Fakultas & Gedung' : 'Daftar Ruangan Fakultas Anda'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {isRektorat
                  ? 'Rekap jumlah ruangan dan ketersediaan per fakultas.'
                  : 'Status ruangan terkini di gedung yang Anda kelola.'}
              </p>
            </div>
            <Link
              to={isRektorat ? '/admin/faculties' : '/admin/rooms'}
              className="text-xs font-semibold text-brand-800 hover:underline sm:text-sm"
            >
              Lihat semua →
            </Link>
          </div>

          {loading ? (
            <p className="mt-6 text-sm text-slate-500">Memuat data...</p>
          ) : isRektorat ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {facultySummary.map((fac) => {
                const theme = facultyTheme[fac.code] ?? defaultFacultyTheme
                const logo = facultyLogos[fac.code]
                return (
                  <div
                    key={fac.fid}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5"
                  >
                    <div
                      className="flex size-12 shrink-0 items-center justify-center rounded-lg p-1.5"
                      style={{ backgroundColor: theme.bg, color: theme.fg }}
                    >
                      {logo ? (
                        <img src={logo} alt={fac.code} className="size-full object-contain" />
                      ) : (
                        <span className="font-display text-sm font-bold">{fac.code}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {fac.code} — {fac.building}
                      </p>
                      <p className="truncate text-xs text-slate-500">{fac.name}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-700">
                        {fac.availableRooms}/{fac.totalRooms} tersedia
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : scopedRooms.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center">
              <p className="text-sm font-medium text-slate-600">Belum ada ruangan di fakultas ini.</p>
              <Link
                to="/admin/rooms"
                className="mt-3 inline-flex rounded-lg bg-brand-800 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-900"
              >
                Tambah Ruangan Pertama
              </Link>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {scopedRooms.slice(0, 6).map((room) => {
                const available = room.status === 'available' || room.status === 'tersedia'
                return (
                  <div key={room.room_id ?? room.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{room.name}</p>
                      <p className="text-xs text-slate-500">
                        {room.category?.category ?? room.category?.name ?? '-'} · Lt. {room.floor ?? '-'} · {room.capacity} orang
                      </p>
                    </div>
                    <span
                      className={[
                        'shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold',
                        available ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
                      ].join(' ')}
                    >
                      {available ? 'Tersedia' : 'Tidak tersedia'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
