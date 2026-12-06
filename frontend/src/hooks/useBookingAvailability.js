import { useEffect, useMemo, useState } from 'react'
import { API_URL, api } from '../utils/api.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)

export function useBookingAvailability(token, rooms, form) {
  const [approvedSlots, setApprovedSlots] = useState([])

  useEffect(() => {
    if (
      !token ||
      rooms.length === 0 ||
      !form.tanggalMulai ||
      !form.tanggalSelesai ||
      form.tanggalSelesai < form.tanggalMulai
    ) {
      return
    }

    let active = true
    api
      .get(apiPath('/bookings/availability'), {
        params: {
          room_ids: rooms.map((r) => r.room_id),
          start_date: form.tanggalMulai,
          end_date: form.tanggalSelesai,
        },
      })
      .then((res) => {
        if (!active) return
        setApprovedSlots(Array.isArray(res.data?.data) ? res.data.data : [])
      })
      .catch(() => {
        if (!active) return
        setApprovedSlots([])
      })

    return () => {
      active = false
    }
  }, [token, rooms, form.tanggalMulai, form.tanggalSelesai])

  const conflictingSlot = useMemo(() => {
    if (!form.jamMulai || !form.jamSelesai || form.jamSelesai <= form.jamMulai) return null
    return (
      approvedSlots.find(
        (slot) => slot.start_time < form.jamSelesai && slot.end_time > form.jamMulai,
      ) ?? null
    )
  }, [approvedSlots, form.jamMulai, form.jamSelesai])

  const capacityStats = useMemo(() => {
    if (rooms.length === 0) return { min: 0, total: 0 }
    const caps = rooms.map((r) => Number(r.capacity) || 0)
    return {
      min: Math.min(...caps),
      total: caps.reduce((sum, c) => sum + c, 0),
    }
  }, [rooms])

  return { approvedSlots, conflictingSlot, capacityStats }
}
