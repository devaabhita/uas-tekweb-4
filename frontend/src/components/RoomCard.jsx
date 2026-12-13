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
        className="relative flex h-20 items-center gap-2 px-2.5 transition-opacity hover:opacity-95 sm:h-28 sm:gap-4 sm:px-4"
        style={{ backgroundColor: theme.bg, color: theme.fg }}
      >
        {logoSrc && (
          <img
            src={logoSrc}
            alt={`Logo ${room.faculty?.name ?? 'Fakultas'}`}
            width="80"
            height="80"
            className="size-10 shrink-0 object-contain sm:size-20"
          />
        )}
        <span className="font-display text-xl font-bold leading-none sm:text-3xl">
          {room.faculty?.code}
        </span>
        <span
          className="absolute right-1.5 top-1.5 max-w-[58%] truncate rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold sm:right-3 sm:top-3 sm:max-w-none sm:px-2.5 sm:py-1 sm:text-xs"
          style={{ color: theme.fg === '#FFFFFF' ? theme.bg : theme.fg }}
        >
          {room.category?.category}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-2.5 sm:p-4">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug sm:text-lg">
          <Link to={detailPath} state={{ room }} className="hover:text-brand-800 hover:underline">
            {room.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-xs text-slate-600 sm:text-sm">{room.description}</p>

        <dl className="mt-2.5 space-y-1.5 text-xs sm:mt-4 sm:space-y-3 sm:text-sm">
          <div>
            <dt className="text-[10px] text-slate-500 sm:text-xs">Fakultas</dt>
            <dd className="truncate font-semibold">{room.faculty?.name ?? '-'}</dd>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 sm:gap-x-4 sm:gap-y-3">
            <div className="min-w-0">
              <dt className="text-[10px] text-slate-500 sm:text-xs">Gedung</dt>
              <dd className="truncate">{room.faculty?.building ?? '-'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[10px] text-slate-500 sm:text-xs">Kapasitas</dt>
              <dd className="truncate">{room.capacity} org</dd>
            </div>
            <div>
              <dt className="text-[10px] text-slate-500 sm:text-xs">Lantai</dt>
              <dd>
                <span className="inline-flex rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-900 sm:px-2 sm:text-xs">
                  Lt. {room.floor}
                </span>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[10px] text-slate-500 sm:text-xs">Tata letak</dt>
              <dd className="truncate">{layoutLabel}</dd>
            </div>
          </div>
        </dl>

        <div className="mt-2.5 rounded-lg bg-slate-50 px-2 py-1.5 text-[11px] font-medium leading-snug text-slate-700 sm:mt-4 sm:px-3 sm:py-2 sm:text-xs">
          <span className="text-slate-500">Waktu ketersediaan: </span>
          <span className={available ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>
            {availabilitySummary}
          </span>
        </div>

        <ul aria-label="Fasilitas utama" className="mb-3 mt-2 flex flex-wrap gap-1 sm:mb-5 sm:mt-3 sm:gap-1.5">
          {mainFacilities.map((facility) => (
            <li
              key={facility}
              className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 sm:px-2.5 sm:py-1 sm:text-xs"
            >
              {facility}
            </li>
          ))}
          {extraFacilities > 0 && (
            <li className="rounded-full px-1 py-0.5 text-[10px] font-medium text-slate-500 sm:px-1.5 sm:py-1 sm:text-xs">
              +{extraFacilities}
            </li>
          )}
        </ul>

        <div className="mt-auto flex flex-col items-stretch gap-1.5 border-t border-slate-100 pt-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 sm:pt-4">
          <Link
            to={detailPath}
            state={{ room }}
            className="order-2 py-1 text-center text-[11px] font-semibold text-brand-800 underline-offset-4 hover:underline sm:order-1 sm:py-0 sm:text-left sm:text-xs"
          >
            Detail & jadwal →
          </Link>

          {selected ? (
            <button
              type="button"
              onClick={() => removeRoom(room.room_id)}
              className="order-1 w-full whitespace-nowrap rounded-lg border border-brand-700 bg-brand-50 px-2.5 py-2 text-xs font-semibold text-brand-900 transition-colors hover:bg-brand-100 sm:order-2 sm:w-auto sm:px-3.5 sm:text-sm"
            >
              Hapus dari daftar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => addRoom(room)}
              disabled={!available}
              className="order-1 w-full whitespace-nowrap rounded-lg bg-brand-800 px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 sm:order-2 sm:w-auto sm:px-3.5 sm:text-sm"
            >
              Pilih ruangan
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
