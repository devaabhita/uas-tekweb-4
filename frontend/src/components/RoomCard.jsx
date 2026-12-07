import { Link } from 'react-router-dom'
import { useBooking } from '../utils/BookingContext.jsx'
import { parseFacilities } from '../utils/api.js'
import { defaultFacultyTheme, facultyLogos, facultyTheme } from '../utils/constants.js'
import {
  formatRoomAvailabilitySummary,
  getLayoutLabel,
  getRoomDetailPath,
  isRoomAvailable,
} from '../utils/roomHelpers.js'

export default function RoomCard({ room }) {
  const { addRoom, removeRoom, isSelected } = useBooking()

  const selected = isSelected(room.room_id)
  const available = isRoomAvailable(room)
  const theme = facultyTheme[room.faculty?.code] ?? defaultFacultyTheme
  const logoSrc = room.faculty?.logo ?? facultyLogos[room.faculty?.code]
  const layoutLabel = getLayoutLabel(room.layout_type)
  const facilities = parseFacilities(room.facilities)
  const mainFacilities = facilities.slice(0, 3)
  const extraFacilities = facilities.length - mainFacilities.length
  const detailPath = getRoomDetailPath(room)
  const availabilitySummary = formatRoomAvailabilitySummary(room)

  return (
    <article
      className={[
        'flex flex-col overflow-hidden rounded-xl border bg-white transition-colors',
        selected
          ? 'border-brand-700 ring-2 ring-brand-700/20'
          : 'border-slate-200 hover:border-slate-300',
      ].join(' ')}
    >
      {/* Logo fakultas */}
      <Link
        to={detailPath}
        state={{ room }}
        className="relative flex h-28 items-center gap-4 px-4 transition-opacity hover:opacity-95"
        style={{ backgroundColor: theme.bg, color: theme.fg }}
      >
        {logoSrc && (
          <img
            src={logoSrc}
            alt={`Logo ${room.faculty?.name ?? 'Fakultas'}`}
            width="80"
            height="80"
            className="size-20 shrink-0 object-contain"
          />
        )}
        <span className="font-display text-3xl font-bold leading-none">{room.faculty?.code}</span>
        <span
          className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold"
          style={{ color: theme.fg === '#FFFFFF' ? theme.bg : theme.fg }}
        >
          {room.category?.category}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg font-bold leading-snug">
          <Link to={detailPath} state={{ room }} className="hover:text-brand-800 hover:underline">
            {room.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{room.description}</p>

        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Fakultas</dt>
            <dd className="font-semibold">{room.faculty?.name ?? '-'}</dd>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <dt className="text-xs text-slate-500">Gedung</dt>
              <dd>{room.faculty?.building ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Kapasitas</dt>
              <dd>{room.capacity} orang</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Lantai</dt>
              <dd>
                <span className="inline-flex rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-900">
                  Lt. {room.floor}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tata letak</dt>
              <dd>{layoutLabel}</dd>
            </div>
          </div>
        </dl>

        <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
          <span className="text-slate-500">Waktu ketersediaan: </span>
          <span className={available ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>
            {availabilitySummary}
          </span>
        </div>

        <ul aria-label="Fasilitas utama" className="mb-5 mt-3 flex flex-wrap gap-1.5">
          {mainFacilities.map((facility) => (
            <li
              key={facility}
              className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
            >
              {facility}
            </li>
          ))}
          {extraFacilities > 0 && (
            <li className="rounded-full px-1.5 py-1 text-xs font-medium text-slate-500">
              +{extraFacilities}
            </li>
          )}
        </ul>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <Link
            to={detailPath}
            state={{ room }}
            className="text-xs font-semibold text-brand-800 underline-offset-4 hover:underline"
          >
            Detail & jadwal →
          </Link>

          {selected ? (
            <button
              type="button"
              onClick={() => removeRoom(room.room_id)}
              className="whitespace-nowrap rounded-lg border border-brand-700 bg-brand-50 px-3.5 py-2 text-sm font-semibold text-brand-900 transition-colors hover:bg-brand-100"
            >
              Hapus dari daftar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => addRoom(room)}
              disabled={!available}
              className="whitespace-nowrap rounded-lg bg-brand-800 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              Pilih ruangan
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
