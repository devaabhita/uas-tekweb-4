import { ROOM_STATUS, layoutTypes } from './constants.js'

export const LECTURE_SESSIONS = [
  { code: 'A', start_time: '07:30', end_time: '08:20' },
  { code: 'B', start_time: '08:30', end_time: '09:20' },
  { code: 'C', start_time: '09:30', end_time: '10:20' },
  { code: 'D', start_time: '10:30', end_time: '11:20' },
  { code: 'E', start_time: '11:30', end_time: '12:20' },
  { code: 'F', start_time: '12:30', end_time: '13:20' },
  { code: 'G', start_time: '13:20', end_time: '14:20' },
  { code: 'H', start_time: '14:30', end_time: '15:20' },
  { code: 'I', start_time: '15:30', end_time: '16:20' },
  { code: 'J', start_time: '16:30', end_time: '17:20' },
  { code: 'K', start_time: '17:30', end_time: '18:20' },
  { code: 'L', start_time: '18:30', end_time: '19:20' },
  { code: 'M', start_time: '19:30', end_time: '20:20' },
  { code: 'N', start_time: '20:30', end_time: '21:20' },
  { code: 'O', start_time: '21:30', end_time: '22:20' },
  { code: 'P', start_time: '22:30', end_time: '23:20' },
]

export const OPERATIONAL_HOURS = {
  start: '07:30',
  end: '23:20',
}

export function isRoomAvailable(room) {
  return room?.status === ROOM_STATUS.AVAILABLE || room?.status === 'tersedia'
}

export function getLayoutLabel(layoutType) {
  return layoutTypes.find((item) => item.value === layoutType)?.label ?? layoutType ?? '-'
}

export function getRoomDetailPath(room) {
  const identifier = room?.slug || room?.room_id || room?.id
  return identifier ? `/rooms/${identifier}` : '/'
}

export function computeAvailableWindows(
  bookedSlots = [],
  openTime = OPERATIONAL_HOURS.start,
  closeTime = OPERATIONAL_HOURS.end,
) {
  if (!Array.isArray(bookedSlots) || bookedSlots.length === 0) {
    return [{ start_time: openTime, end_time: closeTime }]
  }

  const sorted = [...bookedSlots].sort((a, b) => a.start_time.localeCompare(b.start_time))
  const windows = []
  let cursor = openTime

  for (const slot of sorted) {
    if (slot.end_time <= cursor) continue
    if (slot.start_time >= closeTime) break

    if (slot.start_time > cursor) {
      windows.push({
        start_time: cursor,
        end_time: slot.start_time < closeTime ? slot.start_time : closeTime,
      })
    }

    const slotEnd = slot.end_time < closeTime ? slot.end_time : closeTime
    if (slotEnd > cursor) cursor = slotEnd
  }

  if (cursor < closeTime) {
    windows.push({ start_time: cursor, end_time: closeTime })
  }

  return windows
}

export function buildSessionTimeline(bookedSlots = []) {
  return LECTURE_SESSIONS.map((session) => {
    const conflicting = bookedSlots.find(
      (booking) =>
        booking.start_time < session.end_time && booking.end_time > session.start_time,
    )
    return {
      code: session.code,
      start: session.start_time,
      end: session.end_time,
      booked: Boolean(conflicting),
    }
  })
}

export function formatRoomAvailabilitySummary(room) {
  if (!isRoomAvailable(room)) {
    return 'Sedang tidak tersedia'
  }

  const availability = room?.availability
  if (!availability) {
    return `Tersedia Sesi A–P (${OPERATIONAL_HOURS.start}–${OPERATIONAL_HOURS.end} WITA)`
  }

  const windows = availability.available_windows ?? []
  const booked = availability.booked_slots ?? []

  if (windows.length === 0) {
    return 'Jadwal hari ini penuh'
  }

  if (booked.length === 0) {
    return `Tersedia Sesi A–P · ${OPERATIONAL_HOURS.start}–${OPERATIONAL_HOURS.end} WITA`
  }

  const formattedWindows = windows.map((w) => `${w.start_time}–${w.end_time}`).join(', ')
  return `Kosong hari ini: ${formattedWindows} WITA`
}
