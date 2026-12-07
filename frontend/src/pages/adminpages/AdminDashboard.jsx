import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { SearchIcon } from '../../components/Icons.jsx'
import AdminBookingTable from '../../components/admin/AdminBookingTable.jsx'
import AdminFacultySummaryTable from '../../components/admin/AdminFacultySummaryTable.jsx'
import { api, apiPath, unwrapData } from '../../utils/api.js'
import { getAuthHeaders, readAuthSession } from '../../utils/authStorage.js'
import { getLayoutLabel, isRoomAvailable } from '../../utils/roomHelpers.js'
import { usePageSeo } from '../../utils/usePageSeo.js'

export default function AdminDashboard() {
  const outlet = useOutletContext() || {}
  const session = readAuthSession()
  const token = outlet.token || session.token || ''
  const role = outlet.role || session.role || ''
  const faculty = outlet.faculty ?? session.faculty

  const isRektorat = role === 'rektorat'

  usePageSeo({
    title: isRektorat ? 'Dashboard Admin Rektorat' : `Dashboard Admin ${faculty?.code || 'Fakultas'}`,
    description: 'Ringkasan data ruangan, fakultas, dan pengajuan peminjaman ruangan.',
    noIndex: true,
  })

  const [rooms, setRooms] = useState([])
  const [faculties, setFaculties] = useState([])
  const [categories, setCategories] = useState([])
  const [bookings, setBookings] = useState([])
  const [updatingBookingId, setUpdatingBookingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [roomSearch, setRoomSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  useEffect(() => {
    let active = true

    Promise.all([
      api.get(apiPath('/rooms'), { params: { per_page: 1000 } }),
      api.get(apiPath('/faculties')),
      api.get(apiPath('/categories')),
      token
        ? api.get(apiPath('/bookings'), { headers: getAuthHeaders(token) })
        : Promise.resolve({ data: [] }),
    ])
      .then(([roomsRes, facultiesRes, categoriesRes, bookingsRes]) => {
        if (!active) return
        setRooms(unwrapData(roomsRes))
        setFaculties(unwrapData(facultiesRes))
        setCategories(unwrapData(categoriesRes))
        setBookings(unwrapData(bookingsRes))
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
  }, [token])

  const handleBookingDecision = async (bookingId, status) => {
    if (!token) return
    setError('')
    setUpdatingBookingId(bookingId)
    try {
      const res = await api.patch(
        apiPath(`/bookings/${bookingId}/status`),
        { status },
        { headers: getAuthHeaders(token) },
      )
      const updated = res.data?.data
      if (updated) {
        setBookings((prev) => prev.map((b) => (b.booking_id === bookingId ? updated : b)))
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memperbarui status pengajuan booking.')
    } finally {
      setUpdatingBookingId(null)
    }
  }

  const scopedRooms = useMemo(() => {
    if (isRektorat) return rooms
    const myFacultyId = faculty?.faculty_id ?? faculty?.id
    if (!myFacultyId) return []
    return rooms.filter((r) => Number(r.faculty_id ?? r.faculty?.faculty_id) === Number(myFacultyId))
  }, [rooms, isRektorat, faculty])

  const stats = useMemo(() => {
    const total = scopedRooms.length
    const available = scopedRooms.filter(isRoomAvailable).length
    const unavailable = total - available
    const totalCapacity = scopedRooms.reduce((sum, r) => sum + (Number(r.capacity) || 0), 0)
    return { total, available, unavailable, totalCapacity }
  }, [scopedRooms])

  const facultySummary = useMemo(() => {
    return faculties.map((fac) => {
      const fid = fac.faculty_id ?? fac.id
      const facRooms = rooms.filter((r) => Number(r.faculty_id ?? r.faculty?.faculty_id) === Number(fid))
      const availableCount = facRooms.filter(isRoomAvailable).length
      const unavailableCount = facRooms.length - availableCount
      const totalCapacity = facRooms.reduce((sum, r) => sum + (Number(r.capacity) || 0), 0)
      return {
        ...fac,
        fid,
        totalRooms: facRooms.length,
        availableRooms: availableCount,
        unavailableRooms: unavailableCount,
        totalCapacity,
      }
    })
  }, [faculties, rooms])

  const categorySummary = useMemo(() => {
    return categories.map((cat) => {
      const cid = cat.category_id ?? cat.id
      const catRooms = scopedRooms.filter(
        (r) => Number(r.category_id ?? r.category?.category_id) === Number(cid),
      )
      const availableCount = catRooms.filter(isRoomAvailable).length
      const totalCapacity = catRooms.reduce((sum, r) => sum + (Number(r.capacity) || 0), 0)
      return {
        id: cid,
        name: cat.category ?? cat.name,
        total: catRooms.length,
        available: availableCount,
        unavailable: catRooms.length - availableCount,
        totalCapacity,
      }
    })
  }, [categories, scopedRooms])

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase()
    return scopedRooms.filter((room) => {
      const isAvail = isRoomAvailable(room)
      if (statusFilter === 'available' && !isAvail) return false
      if (statusFilter === 'unavailable' && isAvail) return false
      if (!q) return true
      return [
        room.name,
        room.faculty?.name,
        room.faculty?.code,
        room.faculty?.building,
        room.category?.category ?? room.category?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [scopedRooms, roomSearch, statusFilter])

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
                ? 'Pantau rekap fakultas, kategori, dan status ruangan seluruh kampus dalam format tabel.'
                : `Pantau rekap ruangan dan status ketersediaan di ${faculty?.name ?? 'fakultas Anda'}.`}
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

      {/* Tabel Ringkasan Statistik */}
      <section aria-label="Ringkasan statistik" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-bold text-slate-900">Ringkasan Utama</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-3">Total Ruangan</th>
                <th className="px-6 py-3">Tersedia</th>
                <th className="px-6 py-3">Tidak Tersedia</th>
                <th className="px-6 py-3">Total Kapasitas</th>
                {isRektorat && <th className="px-6 py-3">Total Fakultas</th>}
              </tr>
            </thead>
            <tbody>
              <tr className="font-display text-2xl font-bold tabular-nums">
                <td className="px-6 py-4 text-slate-900">{loading ? '—' : stats.total}</td>
                <td className="px-6 py-4 text-emerald-700">{loading ? '—' : stats.available}</td>
                <td className="px-6 py-4 text-rose-700">{loading ? '—' : stats.unavailable}</td>
                <td className="px-6 py-4 text-brand-800">
                  {loading ? '—' : `${stats.totalCapacity} org`}
                </td>
                {isRektorat && (
                  <td className="px-6 py-4 text-brand-900">{loading ? '—' : faculties.length}</td>
                )}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {isRektorat && (
        <AdminFacultySummaryTable loading={loading} facultySummary={facultySummary} />
      )}

      {/* Tabel Rekap Kategori */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-lg font-bold text-slate-900">Rekap Per Kategori Ruangan</h2>
          <p className="text-xs text-slate-500">Distribusi ruangan berdasarkan kategori pemakaian.</p>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Memuat kategori...</div>
          ) : categorySummary.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Belum ada data kategori.</div>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-6 py-3.5">Kategori</th>
                  <th className="px-6 py-3.5 text-right">Jumlah Ruangan</th>
                  <th className="px-6 py-3.5 text-right">Tersedia</th>
                  <th className="px-6 py-3.5 text-right">Tidak Tersedia</th>
                  <th className="px-6 py-3.5 text-right">Total Kapasitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categorySummary.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{item.name}</td>
                    <td className="px-6 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                      {item.total}
                    </td>
                    <td className="px-6 py-3.5 text-right font-semibold text-emerald-700 tabular-nums">
                      {item.available}
                    </td>
                    <td className="px-6 py-3.5 text-right font-semibold text-rose-700 tabular-nums">
                      {item.unavailable}
                    </td>
                    <td className="px-6 py-3.5 text-right text-slate-700 tabular-nums">
                      {item.totalCapacity} org
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Tabel Daftar Ruangan */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {isRektorat ? 'Daftar Ruangan Lintas Fakultas' : 'Daftar Ruangan Fakultas Anda'}
            </h2>
            <p className="text-xs text-slate-500">
              Menampilkan {filteredRooms.length} dari {scopedRooms.length} ruangan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                placeholder="Cari ruangan..."
                aria-label="Cari ruangan di dashboard"
                className="w-48 rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-xs sm:w-56 sm:text-sm"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status ruangan"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium sm:text-sm"
            >
              <option value="all">Semua Status</option>
              <option value="available">Tersedia</option>
              <option value="unavailable">Tidak Tersedia</option>
            </select>

            <Link
              to="/admin/rooms"
              className="rounded-lg bg-brand-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-900 sm:text-sm"
            >
              Kelola CRUD →
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Memuat daftar ruangan...</div>
          ) : filteredRooms.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Tidak ada ruangan yang sesuai dengan filter.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-6 py-3.5">No</th>
                  <th className="px-6 py-3.5">Nama Ruangan</th>
                  {isRektorat && <th className="px-6 py-3.5">Fakultas & Gedung</th>}
                  <th className="px-6 py-3.5">Kategori</th>
                  <th className="px-6 py-3.5">Lantai</th>
                  <th className="px-6 py-3.5">Tata Letak</th>
                  <th className="px-6 py-3.5 text-right">Kapasitas</th>
                  <th className="px-6 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRooms.map((room, idx) => {
                  const available = isRoomAvailable(room)
                  const layoutLabel = getLayoutLabel(room.layout_type)
                  return (
                    <tr key={room.room_id ?? room.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 text-xs font-semibold text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-6 py-3.5 font-bold text-slate-900">{room.name}</td>
                      {isRektorat && (
                        <td className="px-6 py-3.5">
                          <span className="font-semibold text-slate-800">{room.faculty?.code ?? '-'}</span>
                          <p className="text-xs text-slate-500">{room.faculty?.building ?? '-'}</p>
                        </td>
                      )}
                      <td className="px-6 py-3.5">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {room.category?.category ?? room.category?.name ?? '-'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-slate-700 tabular-nums">Lt. {room.floor ?? '-'}</td>
                      <td className="px-6 py-3.5 text-slate-700">{layoutLabel}</td>
                      <td className="px-6 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                        {room.capacity} org
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={[
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
                            available ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
                          ].join(' ')}
                        >
                          <span className={`size-1.5 rounded-full ${available ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                          {available ? 'Tersedia' : 'Tidak tersedia'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <AdminBookingTable
        loading={loading}
        bookings={bookings}
        updatingBookingId={updatingBookingId}
        onDecision={handleBookingDecision}
      />
    </div>
  )
}
