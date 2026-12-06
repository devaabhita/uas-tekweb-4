import { useState } from 'react'
import { Link } from 'react-router-dom'
import BookingHistory from '../../components/BookingHistory.jsx'
import { useBooking } from '../../utils/BookingContext.jsx'
import { API_URL, api } from '../../utils/api.js'
import { defaultFacultyTheme, facultyLogos, facultyTheme } from '../../utils/constants.js'

export default function BookingList() {
  const { rooms, totalRooms, removeRoom, clearRooms } = useBooking()
  const [confirmClear, setConfirmClear] = useState(false)
  const token = localStorage.getItem('token')
  const [myBookings, setMyBookings] = useState([])
  const [loadingBookings, setLoadingBookings] = useState(() => Boolean(token))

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
        setLoadingBookings(false)
      })

    return () => {
      active = false
    }
  }, [token])

  const handleClear = () => {
    clearRooms()
    setConfirmClear(false)
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/" className="text-sm font-semibold text-brand-800 hover:text-brand-900">
        ← Kembali ke daftar ruangan
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Daftar booking</h1>
          <p className="mt-2 text-slate-600">
            {totalRooms > 0
              ? `${totalRooms} ruangan dipilih.`
              : 'Periksa ruangan yang kamu pilih di halaman ini.'}
          </p>
        </div>

        {totalRooms > 0 &&
          (confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Ya, kosongkan
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
            >
              Kosongkan daftar
            </button>
          ))}
      </div>

      {totalRooms === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <h2 className="text-xl font-bold">Belum ada ruangan yang dipilih</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Pilih ruangan dari daftar fakultas, lalu kembali ke sini untuk meninjau pilihanmu.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-lg bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            Cari ruangan
          </Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {rooms.map((room) => {
            const theme = facultyTheme[room.faculty?.code] ?? defaultFacultyTheme
            const logoSrc = room.faculty?.logo ?? facultyLogos[room.faculty?.code]
            return (
              <li
                key={room.room_id}
                className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div
                  className="flex size-16 shrink-0 items-center justify-center rounded-lg p-1.5 sm:size-20"
                  style={{ backgroundColor: theme.bg }}
                >
                  {logoSrc ? (
                    <img
                      src={logoSrc}
                      alt={`Logo ${room.faculty?.name ?? 'Fakultas'}`}
                      className="size-full object-contain"
                    />
                  ) : (
                    <span className="font-display text-lg font-bold" style={{ color: theme.fg }}>
                      {room.faculty?.code}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold leading-snug">{room.name}</h2>
                  <p className="mt-0.5 truncate text-sm text-slate-600">
                    {room.faculty?.name}, {room.faculty?.building}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {room.category?.category}
                    </span>
                    <span>{room.capacity} orang</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => removeRoom(room.room_id)}
                  aria-label={`Hapus ${room.name}`}
                  className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                >
                  Hapus
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {totalRooms > 0 && (
        <div className="mt-6 flex justify-end">
          <Link
            to="/booking/form"
            className="rounded-xl bg-brand-800 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-900"
          >
            {token ? 'Lanjut ke Formulir Peminjaman →' : 'Masuk & Ajukan Peminjaman →'}
          </Link>
        </div>
      )}

      <BookingHistory token={token} />
    </div>
  )
}
