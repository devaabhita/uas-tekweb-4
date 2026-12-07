import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeftIcon } from '../../components/Icons.jsx'
import RoomAvailabilitySchedule from '../../components/RoomAvailabilitySchedule.jsx'
import RoomDetailCard from '../../components/RoomDetailCard.jsx'
import { useBooking } from '../../utils/BookingContext.jsx'
import { api, apiPath, parseFacilities, resolveRoomImg } from '../../utils/api.js'
import {
  OPERATIONAL_HOURS,
  formatRoomAvailabilitySummary,
  getLayoutLabel,
  getRoomDetailPath,
  isRoomAvailable,
} from '../../utils/roomHelpers.js'
import { usePageSeo } from '../../utils/usePageSeo.js'

export default function RoomDetail() {
  const { id } = useParams()
  const location = useLocation()
  const { addRoom, removeRoom, isSelected, totalRooms } = useBooking()

  const initialStateRoom = location.state?.room ?? null
  const [room, setRoom] = useState(initialStateRoom)
  const [loading, setLoading] = useState(!initialStateRoom)
  const [notFoundError, setNotFoundError] = useState(false)

  useEffect(() => {
    if (!id) return
    let active = true

    api
      .get(apiPath(`/rooms/${id}`))
      .then((res) => {
        if (!active) return
        const payload = res.data?.data ?? res.data
        if (payload && (payload.room_id || payload.id)) {
          setRoom({ ...payload, room_id: payload.room_id ?? payload.id })
          setNotFoundError(false)
        } else {
          setNotFoundError(true)
        }
      })
      .catch(() => {
        if (!active) return
        if (!initialStateRoom) {
          setNotFoundError(true)
        }
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const normalizedRoom = useMemo(
    () => (room ? { ...room, room_id: room.room_id ?? room.id } : null),
    [room],
  )

  const seoConfig = useMemo(() => {
    if (loading) {
      return {
        title: 'Memuat Detail Ruangan',
        description: 'Memuat informasi spesifikasi, fasilitas, dan jadwal ketersediaan ruangan Undiksha.',
      }
    }

    if (notFoundError || !normalizedRoom) {
      return {
        title: 'Ruangan Tidak Ditemukan',
        description: 'Data ruangan yang Anda cari tidak tersedia di sistem Ruang Kampus Undiksha.',
        noIndex: true,
      }
    }

    const categoryName = normalizedRoom.category?.category ?? normalizedRoom.category?.name ?? 'Ruangan'
    const facultyCode = normalizedRoom.faculty?.code ?? 'Undiksha'
    const facultyName = normalizedRoom.faculty?.name ?? 'Universitas Pendidikan Ganesha'
    const building = normalizedRoom.faculty?.building ?? 'Gedung Kampus'
    const layoutLabel = getLayoutLabel(normalizedRoom.layout_type)
    const facilities = parseFacilities(normalizedRoom.facilities)
    const availabilitySummary = formatRoomAvailabilitySummary(normalizedRoom)
    const imgUrl = resolveRoomImg(normalizedRoom)
    const detailPath = getRoomDetailPath(normalizedRoom)
    const origin = typeof window !== 'undefined' ? window.location.origin : ''

    const description = [
      `${normalizedRoom.name} (${categoryName}) di ${building}, ${facultyName}, Lantai ${normalizedRoom.floor ?? '-'}.`,
      `Kapasitas ${normalizedRoom.capacity} orang, tata letak ${layoutLabel}.`,
      facilities.length > 0 ? `Fasilitas: ${facilities.join(', ')}.` : null,
      `Ketersediaan: ${availabilitySummary}.`,
    ]
      .filter(Boolean)
      .join(' ')

    const keywords = [
      normalizedRoom.name,
      categoryName,
      facultyCode,
      facultyName,
      building,
      ...facilities,
      'peminjaman ruangan Undiksha',
      'jadwal ketersediaan ruangan',
    ].join(', ')

    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'EventVenue',
      name: normalizedRoom.name,
      description,
      url: `${origin}${detailPath}`,
      ...(imgUrl ? { image: imgUrl } : {}),
      maximumAttendeeCapacity: Number(normalizedRoom.capacity) || 0,
      isAccessibleForFree: true,
      containedInPlace: {
        '@type': 'EducationalOrganization',
        name: `${facultyName} (${building})`,
      },
      amenityFeature: facilities.map((facility) => ({
        '@type': 'LocationFeatureSpecification',
        name: facility,
        value: true,
      })),
      ...(isRoomAvailable(normalizedRoom)
        ? {
            openingHoursSpecification: {
              '@type': 'OpeningHoursSpecification',
              dayOfWeek: [
                'Monday',
                'Tuesday',
                'Wednesday',
                'Thursday',
                'Friday',
                'Saturday',
                'Sunday',
              ],
              opens: OPERATIONAL_HOURS.start,
              closes: OPERATIONAL_HOURS.end,
            },
          }
        : {}),
    }

    return {
      title: `${normalizedRoom.name} - ${facultyCode}`,
      description,
      keywords,
      image: imgUrl,
      canonicalPath: detailPath,
      type: 'place',
      jsonLd,
    }
  }, [loading, notFoundError, normalizedRoom])

  usePageSeo(seoConfig)

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-600">
          Memuat detail ruangan...
        </div>
      </div>
    )
  }

  if (notFoundError || !normalizedRoom) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">Ruangan Tidak Ditemukan</h1>
          <p className="mt-2 text-sm text-slate-600">
            Data ruangan yang Anda cari tidak tersedia atau telah dihapus.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            <ArrowLeftIcon className="size-4" />
            <span>Kembali ke Daftar Ruangan</span>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-800 hover:text-brand-900"
        >
          <ArrowLeftIcon className="size-4" />
          <span>Kembali ke katalog ruangan</span>
        </Link>

        {totalRooms > 0 && (
          <Link
            to="/booking"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-50 px-3.5 py-1.5 text-xs font-bold text-brand-900 hover:bg-brand-100"
          >
            <span>Daftar booking ({totalRooms})</span>
          </Link>
        )}
      </div>

      <RoomDetailCard
        room={normalizedRoom}
        selected={isSelected(normalizedRoom.room_id)}
        onRemove={() => removeRoom(normalizedRoom.room_id)}
        onSelect={() => addRoom(normalizedRoom)}
      />

      <RoomAvailabilitySchedule room={normalizedRoom} />
    </div>
  )
}
