import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'booking_rooms'
const OWNER_KEY = 'booking_owner_id'

const BookingContext = createContext(null)

function getCurrentOwnerKey() {
  try {
    const token = localStorage.getItem('token')
    if (!token) return 'guest'
    const user = JSON.parse(localStorage.getItem('user') || 'null')
    return user?.id != null ? String(user.id) : 'guest'
  } catch {
    return 'guest'
  }
}

function clearStoredBooking() {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(OWNER_KEY)
  } catch {
    // Abaikan jika penyimpanan diblokir.
  }
}

// Ambil pilihan terakhir dari localStorage hanya jika milik sesi user saat ini.
function loadRooms() {
  try {
    const savedOwner = localStorage.getItem(OWNER_KEY)
    const currentOwner = getCurrentOwnerKey()
    if (savedOwner && savedOwner !== 'guest' && savedOwner !== currentOwner) {
      clearStoredBooking()
      return []
    }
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
      if (rooms.length === 0) {
        clearStoredBooking()
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms))
        localStorage.setItem(OWNER_KEY, getCurrentOwnerKey())
      }
    } catch {
      // Penyimpanan penuh atau diblokir: abaikan, daftar tetap jalan di memori.
    }
  }, [rooms])

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === 'token' || event.key === 'user' || event.key === STORAGE_KEY) {
        setRooms(loadRooms())
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const addRoom = useCallback((room) => {
    setRooms((prev) => (prev.some((r) => r.room_id === room.room_id) ? prev : [...prev, room]))
  }, [])

  const removeRoom = useCallback((roomId) => {
    setRooms((prev) => prev.filter((r) => r.room_id !== roomId))
  }, [])

  const clearRooms = useCallback(() => {
    clearStoredBooking()
    setRooms([])
  }, [])

  // Dipanggil setelah login: hapus daftar booking jika sebelumnya milik user lain,
  // atau klaim daftar booking guest ke user yang baru login.
  const syncSessionForUser = useCallback((userId) => {
    const nextOwner = userId != null ? String(userId) : 'guest'
    try {
      const savedOwner = localStorage.getItem(OWNER_KEY)
      if (savedOwner && savedOwner !== 'guest' && savedOwner !== nextOwner) {
        clearStoredBooking()
        setRooms([])
        return
      }
      if (localStorage.getItem(STORAGE_KEY)) {
        localStorage.setItem(OWNER_KEY, nextOwner)
      }
    } catch {
      // Abaikan jika penyimpanan diblokir.
    }
  }, [])

  const isSelected = useCallback((roomId) => rooms.some((r) => r.room_id === roomId), [rooms])

  const value = useMemo(
    () => ({
      rooms,
      totalRooms: rooms.length,
      addRoom,
      removeRoom,
      clearRooms,
      syncSessionForUser,
      isSelected,
    }),
    [rooms, addRoom, removeRoom, clearRooms, syncSessionForUser, isSelected],
  )

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBooking() {
  const ctx = useContext(BookingContext)
  if (!ctx) throw new Error('useBooking harus dipakai di dalam <BookingProvider>')
  return ctx
}
