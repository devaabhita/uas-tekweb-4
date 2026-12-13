import { BOOKING_STATUS } from '../../utils/constants.js'

const bookingStatusBadge = {
  [BOOKING_STATUS.PENDING]: { label: 'Menunggu', cls: 'bg-amber-50 text-amber-800' },
  [BOOKING_STATUS.APPROVED]: { label: 'Disetujui', cls: 'bg-emerald-50 text-emerald-700' },
  [BOOKING_STATUS.REJECTED]: { label: 'Ditolak', cls: 'bg-rose-50 text-rose-700' },
}

export default function AdminBookingTable({
  loading,
  bookings,
  updatingBookingId,
  onDecision,
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Pengajuan Peminjaman Ruangan ({bookings.length})
        </h2>
        <p className="text-xs text-slate-500">
          Daftar pengajuan booking dari user sesuai cakupan akses Anda.
        </p>
      </div>

      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat pengajuan booking...</div>
        ) : bookings.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada pengajuan peminjaman masuk.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-3.5">Kode</th>
                <th className="px-6 py-3.5">Peminjam</th>
                <th className="px-6 py-3.5">Kegiatan & Jadwal</th>
                <th className="px-6 py-3.5">Ruangan</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((item) => {
                const badge = bookingStatusBadge[item.status] ?? bookingStatusBadge.pending
                const busy = updatingBookingId === item.booking_id
                return (
                  <tr key={item.booking_id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-mono text-xs font-bold text-brand-800">
                      {item.booking_code}
                    </td>
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-slate-900">{item.borrower_name}</p>
                      <p className="text-xs text-slate-500">
                        {item.identity_number} · {item.unit}
                      </p>
                    </td>
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-slate-900">{item.activity_name}</p>
                      <p className="text-xs text-slate-500">
                        {item.start_date} s.d. {item.end_date} ({item.start_time?.slice(0, 5)}–
                        {item.end_time?.slice(0, 5)})
                      </p>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-700">
                      {(item.rooms ?? []).map((r) => r.name).join(', ') || '-'}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {item.status === BOOKING_STATUS.PENDING ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onDecision(item.booking_id, BOOKING_STATUS.APPROVED)}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onDecision(item.booking_id, BOOKING_STATUS.REJECTED)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Selesai</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
