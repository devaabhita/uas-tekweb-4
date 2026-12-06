import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import BookingBorrowerFields from '../../components/BookingBorrowerFields.jsx'
import BookingEmptyNotice from '../../components/BookingEmptyNotice.jsx'
import BookingReceipt from '../../components/BookingReceipt.jsx'
import BookingScheduleFields from '../../components/BookingScheduleFields.jsx'
import BookingSummaryAside from '../../components/BookingSummaryAside.jsx'
import { ArrowLeftIcon } from '../../components/Icons.jsx'
import { useBookingAvailability } from '../../hooks/useBookingAvailability.js'
import { useBooking } from '../../utils/BookingContext.jsx'
import { API_URL, api } from '../../utils/api.js'
import { defaultFacultyTheme, facultyLogos, facultyTheme } from '../../utils/constants.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)

export default function BookingForm() {
  const { rooms, totalRooms, removeRoom, clearRooms } = useBooking()
  const location = useLocation()
  const navigate = useNavigate()
  const token = localStorage.getItem('token')

  const [form, setForm] = useState(() => initialBookingForm(readStoredUser()))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState(null)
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

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  const clearError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    clearError(field)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')
    if (rooms.length === 0) return

    const nextErrors = validateBookingForm(form, capacityStats.total, conflictingSlot)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const res = await api.post(
        apiPath('/bookings'),
        buildBookingPayload(form, rooms),
        { headers: { Authorization: `Bearer ${token}` } },
      )

      const saved = res.data?.data
      setReceipt({
        code: saved?.booking_code ?? `BK-${todayISO().replaceAll('-', '')}`,
        submittedAt: new Date().toLocaleString('id-ID'),
        applicant: { ...form },
        bookedRooms: rooms.map((r) => ({ ...r })),
      })
      clearRooms()
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('token')
        localStorage.removeItem('role')
        localStorage.removeItem('faculty')
        localStorage.removeItem('user')
        navigate('/login', { state: { from: location }, replace: true })
        return
      }
      const validationErrors = err.response?.data?.errors
      const firstValidation = validationErrors ? Object.values(validationErrors).flat()[0] : null
      setSubmitError(
        firstValidation ||
          err.response?.data?.message ||
          'Gagal mengirim pengajuan peminjaman ke server.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (receipt) {
    return <BookingReceipt receipt={receipt} />
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/booking"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-800 hover:text-brand-900"
        >
          <ArrowLeftIcon className="size-4" />
          <span>Kembali ke daftar booking</span>
        </Link>
      </div>

      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">
        Formulir Pengajuan Peminjaman
      </h1>
      <p className="mt-1.5 text-sm text-slate-600">
        Lengkapi data penanggung jawab dan jadwal penggunaan untuk {totalRooms} ruangan yang dipilih.
      </p>

      {totalRooms === 0 ? (
        <BookingEmptyNotice />
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 lg:col-span-3"
          >
            <h2 className="border-b border-slate-100 pb-3 font-display text-lg font-bold text-slate-900">
              Data Peminjam & Jadwal Kegiatan
            </h2>

            {submitError && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                {submitError}
              </div>
            )}

            {Object.keys(errors).length > 0 && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                Mohon periksa kembali kolom yang bertanda merah sebelum mengirim pengajuan.
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <BookingBorrowerFields form={form} errors={errors} onFieldChange={updateField} />
              <BookingScheduleFields
                form={form}
                errors={errors}
                approvedSlots={approvedSlots}
                conflictingSlot={conflictingSlot}
                capacityTotal={capacityStats.total}
                onFieldChange={updateField}
                onClearError={clearError}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <label className="flex items-start gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.setuju}
                  onChange={(e) => updateField('setuju', e.target.checked)}
                  className="mt-1 size-4 rounded border-slate-300 text-brand-800 focus:ring-brand-700"
                />
                <span>
                  Saya menyatakan data peminjaman benar dan bersedia menjaga kebersihan serta fasilitas
                  ruangan sesuai tata tertib fakultas terkait.
                </span>
              </label>
              {errors.setuju && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.setuju}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-brand-800 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-900 disabled:cursor-not-allowed disabled:bg-brand-400"
            >
              {submitting ? 'Mengirim pengajuan...' : 'Kirim Pengajuan Peminjaman'}
            </button>
          </form>

          <BookingSummaryAside
            rooms={rooms}
            totalRooms={totalRooms}
            capacityStats={capacityStats}
            onRemoveRoom={removeRoom}
          />
        </div>
      )}
    </div>
  )
}
