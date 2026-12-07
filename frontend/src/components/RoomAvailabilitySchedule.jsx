import { useEffect, useMemo, useState } from 'react'
import { api, apiPath } from '../utils/api.js'
import { todayISO } from '../utils/bookingValidation.js'
import { openRoomChatbot } from '../utils/chatbotBridge.js'
import {
  OPERATIONAL_HOURS,
  buildSessionTimeline,
  computeAvailableWindows,
  isRoomAvailable,
} from '../utils/roomHelpers.js'

function offsetDateISO(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().split('T')[0]
}

export default function RoomAvailabilitySchedule({ room }) {
  const today = todayISO()
  const tomorrow = offsetDateISO(1)
  const roomActive = isRoomAvailable(room)
  const hasInitialToday = room?.availability?.date === today

  const [selectedDate, setSelectedDate] = useState(today)
  const [scheduleState, setScheduleState] = useState(() => ({
    loading: roomActive && !hasInitialToday,
    error: false,
    bookedSlots: hasInitialToday ? (room.availability.booked_slots ?? []) : [],
    availableWindows: hasInitialToday
      ? (room.availability.available_windows ?? [])
      : computeAvailableWindows([]),
  }))

  const handleDateChange = (nextDate) => {
    if (!nextDate || nextDate === selectedDate) return
    setSelectedDate(nextDate)
    if (roomActive) {
      setScheduleState((prev) => ({ ...prev, loading: true, error: false }))
    }
  }

  useEffect(() => {
    if (!room?.room_id || !selectedDate || !roomActive) return

    let active = true

    api
      .get(apiPath('/bookings/availability'), {
        params: {
          room_ids: [room.room_id],
          start_date: selectedDate,
          end_date: selectedDate,
        },
      })
      .then((res) => {
        if (!active) return
        const rows = Array.isArray(res.data?.data) ? res.data.data : []
        const slots = rows.map((slot) => ({
          booking_id: slot.booking_id,
          start_time: slot.start_time,
          end_time: slot.end_time,
        }))
        const windows = Array.isArray(res.data?.available_windows)
          ? res.data.available_windows
          : computeAvailableWindows(slots)

        setScheduleState({
          loading: false,
          error: false,
          bookedSlots: slots,
          availableWindows: windows,
        })
      })
      .catch(() => {
        if (!active) return
        setScheduleState((prev) => ({ ...prev, loading: false, error: true }))
      })

    return () => {
      active = false
    }
  }, [room?.room_id, selectedDate, roomActive])

  const { loading, error: fetchError, bookedSlots, availableWindows } = scheduleState
  const timeline = useMemo(() => buildSessionTimeline(bookedSlots), [bookedSlots])

  return (
    <section
      aria-labelledby="ketersediaan-heading"
      className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
        <div>
          <h2 id="ketersediaan-heading" className="font-display text-lg font-bold text-slate-900">
            Waktu Ketersediaan Ruangan
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Jadwal sesi kuliah A–P ({OPERATIONAL_HOURS.start} – {OPERATIONAL_HOURS.end} WITA). Pilih
            tanggal untuk melihat sesi kosong dan jadwal yang sudah disetujui.
          </p>
        </div>

        {roomActive && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDateChange(today)}
              className={[
                'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                selectedDate === today
                  ? 'border-brand-800 bg-brand-800 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
              ].join(' ')}
            >
              Hari ini
            </button>
            <button
              type="button"
              onClick={() => handleDateChange(tomorrow)}
              className={[
                'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                selectedDate === tomorrow
                  ? 'border-brand-800 bg-brand-800 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
              ].join(' ')}
            >
              Besok
            </button>
            <label htmlFor="room-availability-date" className="sr-only">
              Pilih tanggal cek ketersediaan
            </label>
            <input
              id="room-availability-date"
              type="date"
              min={today}
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
            />
          </div>
        )}
      </div>

      {!roomActive ? (
        <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center">
          <div className="text-sm text-rose-800">
            <p className="font-bold">Ruangan ini sedang tidak tersedia untuk dipinjam.</p>
            <p className="mt-0.5 text-xs">
              Gunakan Chatbot AI untuk mencari ruangan pengganti sesuai kebutuhan kegiatan Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openRoomChatbot(
                `Carikan ruangan pengganti untuk ${room.name} dengan kapasitas minimal ${room.capacity} orang`,
              )
            }
            className="shrink-0 rounded-xl bg-brand-800 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-900"
          >
            Tanya Chatbot AI
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {fetchError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              Gagal memuat jadwal ketersediaan terbaru untuk tanggal {selectedDate}.
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Rentang Waktu Tersedia ({selectedDate})
              </p>
              {loading ? (
                <p className="mt-2 text-xs text-emerald-700">Memeriksa jadwal...</p>
              ) : availableWindows.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {availableWindows.map((win) => (
                    <span
                      key={`${win.start_time}-${win.end_time}`}
                      className="inline-flex items-center rounded-lg border border-emerald-200 bg-white px-3 py-1 text-xs font-bold text-emerald-800 tabular-nums"
                    >
                      {win.start_time} – {win.end_time} WITA
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs font-semibold text-rose-700">
                  Seluruh jam operasional pada tanggal ini sudah terisi.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Jadwal Terpakai (Disetujui Admin)
              </p>
              {loading ? (
                <p className="mt-2 text-xs text-slate-500">Memeriksa jadwal...</p>
              ) : bookedSlots.length > 0 ? (
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {bookedSlots.map((slot, idx) => (
                    <li
                      key={slot.booking_id ?? `${slot.start_time}-${idx}`}
                      className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800 tabular-nums"
                    >
                      {slot.start_time} – {slot.end_time} WITA
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-600">
                  Belum ada peminjaman yang disetujui pada tanggal ini.
                </p>
              )}
            </div>
          </div>

          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Peta Sesi Kuliah A–P ({selectedDate})
              </p>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
                  Tersedia
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-rose-500" aria-hidden="true" />
                  Terpakai
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
              {timeline.map((slot) => (
                <div
                  key={slot.code}
                  className={[
                    'rounded-lg border px-2.5 py-2 text-center text-xs tabular-nums',
                    slot.booked
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-emerald-200 bg-emerald-50/70 text-emerald-800',
                  ].join(' ')}
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-wide">
                    Sesi {slot.code}
                  </p>
                  <p className="mt-0.5 font-semibold">
                    {slot.start}–{slot.end}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium">
                    {slot.booked ? 'Terpakai' : 'Kosong'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
