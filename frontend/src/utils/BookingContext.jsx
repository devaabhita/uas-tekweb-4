import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'booking_rooms'

const BookingContext = createContext(null)

// Ambil pilihan terakhir dari localStorage supaya tidak hilang saat halaman di-refresh.
function loadRooms() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export function BookingProvider({ children }) {
  const [rooms, setRooms] = useState(loadRooms)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms))
    } catch {
      // Penyimpanan penuh atau diblokir: abaikan, daftar tetap jalan di memori.
    }
  }, [rooms])

  const addRoom = useCallback((room) => {
    setRooms((prev) => (prev.some((r) => r.room_id === room.room_id) ? prev : [...prev, room]))
  }, [])

  const removeRoom = useCallback((roomId) => {
    setRooms((prev) => prev.filter((r) => r.room_id !== roomId))
  }, [])

  const clearRooms = useCallback(() => setRooms([]), [])

  const isSelected = useCallback((roomId) => rooms.some((r) => r.room_id === roomId), [rooms])

  const value = useMemo(
    () => ({
      rooms,
      totalRooms: rooms.length,
      addRoom,
      removeRoom,
      clearRooms,
      isSelected,
    }),
    [rooms, addRoom, removeRoom, clearRooms, isSelected],
  )

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBooking() {
  const ctx = useContext(BookingContext)
  if (!ctx) throw new Error('useBooking harus dipakai di dalam <BookingProvider>')
  return ctx
}
