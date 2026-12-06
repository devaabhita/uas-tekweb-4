import { Link } from 'react-router-dom'
import { TrashIcon } from './Icons.jsx'
import { defaultFacultyTheme, facultyLogos, facultyTheme } from '../utils/constants.js'

export default function BookingSummaryAside({ rooms, totalRooms, capacityStats, onRemoveRoom }) {
  return (
    <aside className="space-y-4 lg:col-span-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Ringkasan Ruangan ({totalRooms})
          </h2>
          <Link to="/" className="text-xs font-semibold text-brand-800 hover:underline">
            + Tambah
          </Link>
        </div>

        <ul className="mt-4 space-y-3">
          {rooms.map((room) => {
            const theme = facultyTheme[room.faculty?.code] ?? defaultFacultyTheme
            const logo = room.faculty?.logo ?? facultyLogos[room.faculty?.code]
            return (
              <li
                key={room.room_id}
                className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"
              >
                <div
                  className="flex size-12 shrink-0 items-center justify-center rounded-lg p-1"
                  style={{ backgroundColor: theme.bg, color: theme.fg }}
                >
                  {logo ? (
                    <img src={logo} alt={room.faculty?.code} className="size-full object-contain" />
                  ) : (
                    <span className="font-display text-xs font-bold">{room.faculty?.code}</span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">{room.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {room.faculty?.code} · {room.faculty?.building}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {room.category?.category ?? room.category?.name} · {room.capacity} orang
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveRoom(room.room_id)}
                  aria-label={`Hapus ${room.name}`}
                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <TrashIcon className="size-4" />
                </button>
              </li>
            )
          })}
        </ul>

        <div className="mt-5 space-y-2 rounded-xl bg-brand-50 p-4 text-xs text-brand-950">
          <div className="flex justify-between">
            <span>Total ruangan dipilih</span>
            <strong className="tabular-nums">{totalRooms} ruangan</strong>
          </div>
          <div className="flex justify-between">
            <span>Kapasitas ruangan terkecil</span>
            <strong className="tabular-nums">{capacityStats.min} orang</strong>
          </div>
          <div className="flex justify-between">
            <span>Total kapasitas gabungan</span>
            <strong className="tabular-nums">{capacityStats.total} orang</strong>
          </div>
        </div>
      </div>
    </aside>
  )
}
