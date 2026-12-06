import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftIcon } from '../../components/Icons.jsx'
import RoomDetailCard from '../../components/RoomDetailCard.jsx'
import RoomReviews from '../../components/RoomReviews.jsx'
import { useBooking } from '../../utils/BookingContext.jsx'
import { API_URL, api, parseFacilities } from '../../utils/api.js'
import {
  defaultFacultyTheme,
  facultyLogos,
  facultyTheme,
  layoutTypes,
} from '../../utils/constants.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)

const INITIAL_REVIEWS = [
  {
    id: 1,
    author: 'Komang Adi Pratama',
    unit: 'BEM Fakultas',
    rating: 5,
    comment: 'Ruangan bersih, AC dingin, dan proyektor berfungsi dengan sangat baik saat seminar kemarin.',
    date: '14 Nov 2026',
  },
  {
    id: 2,
    author: 'Ni Putu Ayu Lestari',
    unit: 'Himpunan Mahasiswa Jurusan',
    rating: 4,
    comment: 'Lokasi mudah ditemukan di gedung fakultas. Penataan kursi juga rapi dan sesuai kapasitas.',
    date: '22 Nov 2026',
  },
]

export default function RoomDetail() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { removeRoom, isSelected, totalRooms } = useBooking()

  const initialStateRoom = location.state?.room ?? null
  const [room, setRoom] = useState(initialStateRoom)
  const [loading, setLoading] = useState(!initialStateRoom)
  const [notFoundError, setNotFoundError] = useState(false)
  const [reviews, setReviews] = useState(INITIAL_REVIEWS)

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
        if (initialStateRoom) {
          setRoom(initialStateRoom)
          setNotFoundError(false)
        } else {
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
  }, [id, initialStateRoom])

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return '0.0'
    const sum = reviews.reduce((acc, item) => acc + item.rating, 0)
    return (sum / reviews.length).toFixed(1)
  }, [reviews])

  const handleReviewSubmit = (e) => {
    e.preventDefault()
    setReviewError('')
    setReviewSubmitted(false)

    if (reviewerName.trim().length < 2) {
      setReviewError('Nama pengulas minimal 2 karakter.')
      return
    }
    if (commentInput.trim().length < 8) {
      setReviewError('Ulasan minimal 8 karakter agar informatif.')
      return
    }

    const newReview = {
      id: Date.now(),
      author: reviewerName.trim(),
      unit: reviewerUnit.trim() || 'Civitas Akademika',
      rating: ratingInput,
      comment: commentInput.trim(),
      date: new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    }

    setReviews((prev) => [newReview, ...prev])
    setReviewerName('')
    setReviewerUnit('')
    setRatingInput(5)
    setCommentInput('')
    setReviewSubmitted(true)
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-600">
          Memuat detail ruangan...
        </div>
      </div>
    )
  }

  if (notFoundError || !room) {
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

  const normalizedRoom = { ...room, room_id: room.room_id ?? room.id }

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
        averageRating={averageRating}
        reviewCount={reviews.length}
        onRemove={() => removeRoom(normalizedRoom.room_id)}
        onSelect={() => navigate('/login')}
      />

      <RoomReviews
        reviews={reviews}
        averageRating={averageRating}
        onAddReview={(newReview) => setReviews((prev) => [newReview, ...prev])}
      />
    </div>
  )
}
