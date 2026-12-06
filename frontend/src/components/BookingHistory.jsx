import { useEffect, useState } from 'react'
import { API_URL, api } from '../utils/api.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)

const statusLabels = {
  pending: { label: 'Menunggu persetujuan', badge: 'bg-amber-50 text-amber-800' },
  approved: { label: 'Disetujui', badge: 'bg-emerald-50 text-emerald-700' },
  rejected: { label: 'Ditolak', badge: 'bg-rose-50 text-rose-700' },
}

export default function BookingHistory({ token }) {
  const [myBookings, setMyBookings] = useState([])
  const [loading, setLoading] = useState(() => Boolean(token))

  useEffect(() => {
    if (!token) return
    let active = true

    api
      .get(apiPath('/bookings'), {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (!active) return
        setMyBookings(Array.isArray(res.data) ? res.data : (res.data?.data ?? []))
      })
      .catch(() => {
        if (!active) return
        setMyBookings([])
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [token])

  if (!token) return null

  return (
    <section className="mt-12 border-t border-slate-200 pt-8">
      <h2 className="font-display text-2xl font-bold text-slate-900">Riwayat Pengajuan Saya</h2>
      <p className="mt-1 text-sm text-slate-600">
        Status pengajuan peminjaman ruangan yang pernah Anda kirim.
      </p>

      {loading ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Memuat riwayat pengajuan...
        </div>
      ) : myBookings.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          Belum ada pengajuan peminjaman yang dikirim.
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {myBookings.map((item) => {
            const badge = statusLabels[item.status] ?? statusLabels.pending
            return (
              <li
                key={item.booking_id}
                className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-brand-800">
                    {item.booking_code}
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.badge}`}>
                    {badge.label}
                  </span>
                </div>
                <p className="mt-1 font-bold text-slate-900">{item.activity_name}</p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {item.start_date} s.d. {item.end_date} · {item.start_time?.slice(0, 5)} –{' '}
                  {item.end_time?.slice(0, 5)} · {item.participants} peserta
                </p>
                <p className="mt-1 text-xs text-slate-700">
                  Ruangan: {(item.rooms ?? []).map((r) => r.name).join(', ') || '-'}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
