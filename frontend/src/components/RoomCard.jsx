import { useBooking } from '../utils/BookingContext.jsx'
import { parseFacilities } from '../utils/api.js'
import {
  defaultFacultyTheme,
  facultyLogos,
  facultyTheme,
  layoutTypes,
} from '../utils/constants.js'

export default function RoomCard({ room }) {
<<<<<<< HEAD
  const { addRoom, removeRoom, isSelected } = useBooking()
=======
  const navigate = useNavigate()
  const { addRoom, removeRoom, isSelected } = useBooking()

  const handleSelect = () => {
    if (!localStorage.getItem('token')) {
      navigate('/login')
      return
    }
    addRoom(room)
  }
>>>>>>> 83d067d5d6ccb8fd4684fb8d14b935adf2c32aa3

  const selected = isSelected(room.room_id)
  const available = room.status === 'available'
  const theme = facultyTheme[room.faculty?.code] ?? defaultFacultyTheme
  const logoSrc = room.faculty?.logo ?? facultyLogos[room.faculty?.code]
  const layoutLabel = layoutTypes.find((l) => l.value === room.layout_type)?.label
  const facilities = parseFacilities(room.facilities)
  const mainFacilities = facilities.slice(0, 3)
  const extraFacilities = facilities.length - mainFacilities.length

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
      <div
        className="relative flex h-28 items-center gap-4 px-4"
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
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg font-bold leading-snug">{room.name}</h3>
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
              <dd>{layoutLabel ?? '-'}</dd>
            </div>
          </div>
        </dl>

        <ul aria-label="Fasilitas utama" className="mb-5 mt-4 flex flex-wrap gap-1.5">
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

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <span
            className={[
              'inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold',
              available ? 'text-emerald-700' : 'text-rose-700',
            ].join(' ')}
          >
            <span
              aria-hidden="true"
              className={['size-2 rounded-full', available ? 'bg-emerald-500' : 'bg-rose-500'].join(
                ' ',
              )}
            />
            {available ? 'Tersedia' : 'Tidak tersedia'}
          </span>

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
<<<<<<< HEAD
              onClick={() => addRoom(room)}
=======
              onClick={handleSelect}
>>>>>>> 83d067d5d6ccb8fd4684fb8d14b935adf2c32aa3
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
