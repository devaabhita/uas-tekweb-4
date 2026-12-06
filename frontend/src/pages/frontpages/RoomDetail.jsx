import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftIcon, BuildingIcon, CheckIcon, UsersIcon } from '../../components/Icons.jsx'
import { useBooking } from '../../utils/BookingContext.jsx'
import { API_URL, api, parseFacilities } from '../../utils/api.js'
import { usePageSeo } from '../../utils/usePageSeo.js'
import {
  defaultFacultyTheme,
  facultyLogos,
  facultyTheme,
  layoutTypes,
} from '../../utils/constants.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)
const apiOrigin = API_URL.replace(/\/api\/?$/, '').replace(/\/+$/, '')

function resolveRoomImg(room) {
  const raw = room?.img_url || room?.img
  if (!raw) return null
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) return raw
  if (raw.startsWith('/')) return `${apiOrigin}${raw}`
  return `${apiOrigin}/storage/${raw.replace(/^storage\//, '')}`
}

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

function StarRow({ value, size = 'size-4' }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Rating ${value} dari 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          viewBox="0 0 24 24"
          className={`${size} ${star <= value ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'}`}
          aria-hidden="true"
        >
          <path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z" />
        </svg>
      ))}
    </span>
  )
}

export default function RoomDetail() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { removeRoom, isSelected, totalRooms } = useBooking()

  const initialStateRoom = location.state?.room ?? null
  const [room, setRoom] = useState(initialStateRoom)
  const [loading, setLoading] = useState(!initialStateRoom)
  const [notFoundError, setNotFoundError] = useState(false)

  // State rating & ulasan (useState)
  const [reviews, setReviews] = useState(INITIAL_REVIEWS)
  const [reviewerName, setReviewerName] = useState('')
  const [reviewerUnit, setReviewerUnit] = useState('')
  const [ratingInput, setRatingInput] = useState(5)
  const [commentInput, setCommentInput] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [reviewSubmitted, setReviewSubmitted] = useState(false)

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
        // Fallback ke state router bila server tidak aktif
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

  const seoTitle = loading
    ? 'Memuat Detail Ruangan'
    : notFoundError || !room
      ? 'Ruangan Tidak Ditemukan'
      : `${room.name}${room.faculty?.code ? ` (${room.faculty.code})` : ''}`

  const seoDescription =
    !loading && !notFoundError && room
      ? room.description ||
        `${room.name}${room.faculty?.name ? ` di ${room.faculty.name}` : ''}, kapasitas ${room.capacity ?? 0} orang, lantai ${room.floor ?? 1}.`
      : 'Informasi detail fasilitas, kapasitas, dan ketersediaan ruangan kampus Undiksha.'

  usePageSeo({ title: seoTitle, description: seoDescription })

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
  const selected = isSelected(normalizedRoom.room_id)
  const available = normalizedRoom.status === 'available' || normalizedRoom.status === 'tersedia'
  const theme = facultyTheme[normalizedRoom.faculty?.code] ?? defaultFacultyTheme
  const logoSrc = normalizedRoom.faculty?.logo ?? facultyLogos[normalizedRoom.faculty?.code]
  const imgSrc = resolveRoomImg(normalizedRoom)
  const layoutLabel =
    layoutTypes.find((l) => l.value === normalizedRoom.layout_type)?.label ??
    normalizedRoom.layout_type ??
    '-'
  const facilities = parseFacilities(normalizedRoom.facilities)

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

      {/* Kartu Utama Detail Ruangan */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid lg:grid-cols-5">
          {/* Media / Banner Fakultas */}
          <div className="relative lg:col-span-2">
            {imgSrc ? (
              <img
                src={imgSrc}
                alt={normalizedRoom.name}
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
                    alt={`Logo ${normalizedRoom.faculty?.name ?? 'Fakultas'}`}
                    className="size-28 object-contain"
                  />
                )}
                <div>
                  <span className="font-display text-4xl font-extrabold">{normalizedRoom.faculty?.code ?? 'UNDIKSHA'}</span>
                  <p className="mt-1 text-sm font-semibold opacity-90">{normalizedRoom.faculty?.building ?? 'Gedung Kampus'}</p>
                </div>
              </div>
            )}

            <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-slate-800 shadow-sm">
              {normalizedRoom.category?.category ?? normalizedRoom.category?.name ?? 'Ruangan'}
            </span>
          </div>

          {/* Informasi Lengkap */}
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
                <span className="text-slate-500">({reviews.length} ulasan)</span>
              </div>
            </div>

            <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {normalizedRoom.name}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {normalizedRoom.description || 'Ruangan perkuliahan dan kegiatan civitas akademika Universitas Pendidikan Ganesha.'}
            </p>

            {/* Grid Spesifikasi Gedung & Ruangan */}
            <dl className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <BuildingIcon className="size-3.5" />
                  <span>Fakultas</span>
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {normalizedRoom.faculty?.code ?? '-'}
                </dd>
                <dd className="text-xs text-slate-600">{normalizedRoom.faculty?.name ?? '-'}</dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Gedung & Lantai</dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {normalizedRoom.faculty?.building ?? '-'}
                </dd>
                <dd className="text-xs font-semibold text-brand-800">Lantai {normalizedRoom.floor ?? '-'}</dd>
              </div>

              <div>
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <UsersIcon className="size-3.5" />
                  <span>Kapasitas</span>
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">{normalizedRoom.capacity} orang</dd>
                <dd className="text-xs text-slate-500">Maksimum peserta</dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Tata Letak</dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">{layoutLabel}</dd>
                <dd className="text-xs text-slate-500">Susunan ruang</dd>
              </div>
            </dl>

            {/* Fasilitas */}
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

            {/* Tombol Aksi */}
            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
              {selected ? (
                <>
                  <button
                    type="button"
                    onClick={() => removeRoom(normalizedRoom.room_id)}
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
                  onClick={() => navigate('/login')}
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

      {/* Bagian Rating & Ulasan (useState) */}
      <section aria-labelledby="ulasan-heading" className="mt-8 grid gap-6 lg:grid-cols-5">
        {/* Form Tambah Ulasan */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <h2 id="ulasan-heading" className="font-display text-lg font-bold text-slate-900">
            Beri Rating & Ulasan
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Bagikan pengalaman Anda menggunakan ruangan ini untuk membantu peminjam lain.
          </p>

          {reviewError && (
            <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {reviewError}
            </div>
          )}

          {reviewSubmitted && (
            <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              Terima kasih! Ulasan Anda berhasil ditambahkan.
            </div>
          )}

          <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">Rating Ruangan</span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingInput(star)}
                    aria-label={`Beri ${star} bintang`}
                    className="rounded-lg p-1 transition-transform hover:scale-110"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className={`size-7 ${star <= ratingInput ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-300'}`}
                      aria-hidden="true"
                    >
                      <path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z" />
                    </svg>
                  </button>
                ))}
                <span className="ml-2 text-xs font-bold text-slate-700">{ratingInput}/5</span>
              </div>
            </div>

            <div>
              <label htmlFor="rev-name" className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Anda <span className="text-rose-600">*</span>
              </label>
              <input
                id="rev-name"
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Nama mahasiswa / dosen / panitia"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                required
              />
            </div>

            <div>
              <label htmlFor="rev-unit" className="mb-1 block text-xs font-semibold text-slate-700">
                Organisasi / Jurusan (opsional)
              </label>
              <input
                id="rev-unit"
                type="text"
                value={reviewerUnit}
                onChange={(e) => setReviewerUnit(e.target.value)}
                placeholder="Contoh: HMJ TI / UKM Musik"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
              />
            </div>

            <div>
              <label htmlFor="rev-comment" className="mb-1 block text-xs font-semibold text-slate-700">
                Ulasan <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="rev-comment"
                rows="3"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Tulis kondisi fasilitas, kenyamanan, atau catatan pemakaian..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-900"
            >
              Kirim Ulasan
            </button>
          </form>
        </div>

        {/* Daftar Ulasan */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Ulasan Pengguna ({reviews.length})
              </h3>
              <p className="text-xs text-slate-500">Penilaian dari kegiatan sebelumnya.</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2">
              <span className="font-display text-2xl font-extrabold text-amber-700">{averageRating}</span>
              <div className="text-xs">
                <StarRow value={Math.round(Number(averageRating))} size="size-3.5" />
                <p className="font-medium text-amber-800">dari 5 bintang</p>
              </div>
            </div>
          </div>

          <ul className="mt-4 space-y-4">
            {reviews.map((rev) => (
              <li key={rev.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{rev.author}</p>
                    <p className="text-xs text-slate-500">
                      {rev.unit} · {rev.date}
                    </p>
                  </div>
                  <StarRow value={rev.rating} />
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-700">{rev.comment}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
