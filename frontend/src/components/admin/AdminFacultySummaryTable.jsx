import { Link } from 'react-router-dom'
import { defaultFacultyTheme, facultyLogos, facultyTheme } from '../../utils/constants.js'

export default function AdminFacultySummaryTable({ loading, facultySummary }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Monitoring 8 Fakultas & Gedung
          </h2>
          <p className="text-xs text-slate-500">
            Rekap jumlah ruangan, ketersediaan, dan total kapasitas tiap fakultas.
          </p>
        </div>
        <Link
          to="/admin/faculties"
          className="text-xs font-semibold text-brand-800 hover:underline sm:text-sm"
        >
          Kelola Fakultas →
        </Link>
      </div>

      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat data fakultas...</div>
        ) : facultySummary.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Belum ada data fakultas.</div>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-3.5">No</th>
                <th className="px-6 py-3.5">Fakultas</th>
                <th className="px-6 py-3.5">Gedung</th>
                <th className="px-6 py-3.5 text-right">Total Ruangan</th>
                <th className="px-6 py-3.5 text-right">Tersedia</th>
                <th className="px-6 py-3.5 text-right">Tidak Tersedia</th>
                <th className="px-6 py-3.5 text-right">Kapasitas</th>
                <th className="px-6 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facultySummary.map((fac, idx) => {
                const theme = facultyTheme[fac.code] ?? defaultFacultyTheme
                const logo = facultyLogos[fac.code]
                return (
                  <tr key={fac.fid} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 text-xs font-semibold text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex size-9 shrink-0 items-center justify-center rounded-lg p-1"
                          style={{ backgroundColor: theme.bg, color: theme.fg }}
                        >
                          {logo ? (
                            <img src={logo} alt={fac.code} className="size-full object-contain" />
                          ) : (
                            <span className="font-display text-xs font-bold">{fac.code}</span>
                          )}
                        </div>
                        <div>
                          <span className="font-bold text-slate-900">{fac.code}</span>
                          <p className="text-xs text-slate-500">{fac.name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">{fac.building}</td>
                    <td className="px-6 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                      {fac.totalRooms}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 tabular-nums">
                        {fac.availableRooms}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700 tabular-nums">
                        {fac.unavailableRooms}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right text-slate-700 tabular-nums">
                      {fac.totalCapacity} org
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to="/admin/rooms"
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-brand-50"
                      >
                        Lihat
                      </Link>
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
