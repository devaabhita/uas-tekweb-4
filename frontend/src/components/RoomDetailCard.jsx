import { Link } from 'react-router-dom'
import { BuildingIcon, CheckIcon, UsersIcon } from './Icons.jsx'
import StarRow from './StarRow.jsx'
import { API_URL, parseFacilities } from '../utils/api.js'
import {
  defaultFacultyTheme,
  facultyLogos,
  facultyTheme,
  layoutTypes,
} from '../utils/constants.js'

const apiOrigin = API_URL.replace(/\/api\/?$/, '').replace(/\/+$/, '')

function resolveRoomImg(room) {
  const raw = room?.img_url || room?.img
  if (!raw) return null
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) return raw
  if (raw.startsWith('/')) return `${apiOrigin}${raw}`
  return `${apiOrigin}/storage/${raw.replace(/^storage\//, '')}`
}

export default function RoomDetailCard({
  room,
  selected,
  averageRating,
  reviewCount,
  onRemove,
  onSelect,
}) {
  const available = room.status === 'available' || room.status === 'tersedia'
  const theme = facultyTheme[room.faculty?.code] ?? defaultFacultyTheme
  const logoSrc = room.faculty?.logo ?? facultyLogos[room.faculty?.code]
  const imgSrc = resolveRoomImg(room)
  const layoutLabel =
    layoutTypes.find((l) => l.value === room.layout_type)?.label ?? room.layout_type ?? '-'
  const facilities = parseFacilities(room.facilities)

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="grid lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={room.name}
              className="h-64 w-full object-cover lg:h-full lg:min-h-[360px]"
            />
          ) : (
            <div
              className="flex h-64 flex-col items-center justify-center gap-4 p-8 text-center lg:h-full lg:min-h-[360px]"
              style={{ backgroundColor: theme.bg, color: theme.fg }}
            >
              {logoSrc && (
                <img
                  src={logoSrc}
                  alt={`Logo ${room.faculty?.name ?? 'Fakultas'}`}
                  className="size-28 object-contain"
                />
              )}
              <div>
                <span className="font-display text-4xl font-extrabold">
                  {room.faculty?.code ?? 'UNDIKSHA'}
                </span>
                <p className="mt-1 text-sm font-semibold opacity-90">
                  {room.faculty?.building ?? 'Gedung Kampus'}
                </p>
              </div>
            </div>
          )}

          <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-slate-800 shadow-sm">
            {room.category?.category ?? room.category?.name ?? 'Ruangan'}
          </span>
        </div>

        <div className="flex flex-col p-6 sm:p-8 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className={[
                'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold',
                available ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
              ].join(' ')}
            >
              <span className={`size-2 rounded-full ${available ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              {available ? 'Tersedia untuk dipinjam' : 'Sedang tidak tersedia'}
            </span>

            <div className="flex items-center gap-2 text-sm">
              <StarRow value={Math.round(Number(averageRating))} />
              <span className="font-bold text-slate-900">{averageRating}</span>
              <span className="text-slate-500">({reviewCount} ulasan)</span>
            </div>
          </div>

          <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {room.name}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            {room.description ||
              'Ruangan perkuliahan dan kegiatan civitas akademika Universitas Pendidikan Ganesha.'}
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <BuildingIcon className="size-3.5" />
                <span>Fakultas</span>
              </dt>
              <dd className="mt-1 text-sm font-bold text-slate-900">{room.faculty?.code ?? '-'}</dd>
              <dd className="text-xs text-slate-600">{room.faculty?.name ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Gedung & Lantai</dt>
              <dd className="mt-1 text-sm font-bold text-slate-900">
                {room.faculty?.building ?? '-'}
              </dd>
              <dd className="text-xs font-semibold text-brand-800">Lantai {room.floor ?? '-'}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <UsersIcon className="size-3.5" />
                <span>Kapasitas</span>
              </dt>
              <dd className="mt-1 text-sm font-bold text-slate-900">{room.capacity} orang</dd>
              <dd className="text-xs text-slate-500">Maksimum peserta</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Tata Letak</dt>
              <dd className="mt-1 text-sm font-bold text-slate-900">{layoutLabel}</dd>
              <dd className="text-xs text-slate-500">Susunan ruang</dd>
            </div>
          </dl>

          <div className="mt-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Fasilitas Tersedia
            </h2>
            {facilities.length > 0 ? (
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {facilities.map((item) => (
                  <li
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700"
                  >
                    <CheckIcon className="size-3.5 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Belum ada rincian fasilitas tercatat.</p>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
            {selected ? (
              <>
                <button
                  type="button"
                  onClick={onRemove}
                  className="rounded-xl border border-brand-700 bg-brand-50 px-5 py-3 text-sm font-semibold text-brand-900 transition-colors hover:bg-brand-100"
                >
                  Hapus dari Daftar Pilihan
                </button>
                <Link
                  to="/booking/form"
                  className="rounded-xl bg-accent-500 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-600"
                >
                  Ajukan Peminjaman →
                </Link>
              </>
            ) : (
              <button
                type="button"
                onClick={onSelect}
                disabled={!available}
                className="rounded-xl bg-brand-800 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                {available ? 'Pilih Ruangan' : 'Ruangan Tidak Tersedia'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
