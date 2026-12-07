import { TrashIcon } from '../Icons.jsx'
import { parseFacilities, resolveRoomImg } from '../../utils/api.js'
import { defaultFacultyTheme, facultyTheme } from '../../utils/constants.js'
import { getLayoutLabel, isRoomAvailable } from '../../utils/roomHelpers.js'

export default function RoomTable({ loading, rooms, onEdit, onDelete }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500">Memuat daftar ruangan...</div>
      ) : rooms.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-base font-bold text-slate-800">Tidak ada ruangan ditemukan</p>
          <p className="mt-1 text-sm text-slate-500">
            Coba ubah filter pencarian atau tambahkan ruangan baru.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3.5">Ruangan</th>
                <th className="px-4 py-3.5">Fakultas & Gedung</th>
                <th className="px-4 py-3.5">Kategori</th>
                <th className="px-4 py-3.5">Spesifikasi</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rooms.map((room) => {
                const id = room.room_id ?? room.id
                const imgSrc = resolveRoomImg(room)
                const available = isRoomAvailable(room)
                const theme = facultyTheme[room.faculty?.code] ?? defaultFacultyTheme
                const facilities = parseFacilities(room.facilities)

                return (
                  <tr key={id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        {imgSrc ? (
                          <img
                            src={imgSrc}
                            alt={room.name}
                            className="size-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                          />
                        ) : (
                          <div
                            className="flex size-12 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                            style={{ backgroundColor: theme.bg, color: theme.fg }}
                          >
                            {room.faculty?.code ?? 'RK'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900">{room.name}</p>
                          {facilities.length > 0 && (
                            <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                              {facilities.join(', ')}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-800">{room.faculty?.code ?? '-'}</p>
                      <p className="text-xs text-slate-500">{room.faculty?.building ?? '-'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {room.category?.category ?? room.category?.name ?? '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">{room.capacity} orang</p>
                      <p>
                        Lt. {room.floor ?? '-'} · {getLayoutLabel(room.layout_type)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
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
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(room)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(room)}
                          aria-label={`Hapus ${room.name}`}
                          className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <TrashIcon className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
