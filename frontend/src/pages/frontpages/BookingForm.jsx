import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeftIcon, CheckIcon, TrashIcon } from '../../components/Icons.jsx'
import { useBooking } from '../../utils/BookingContext.jsx'
import { API_URL, api } from '../../utils/api.js'
import { usePageSeo } from '../../utils/usePageSeo.js'
import { defaultFacultyTheme, facultyLogos, facultyTheme } from '../../utils/constants.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)
const todayISO = () => new Date().toISOString().split('T')[0]
const HALF_HOUR_REGEX = /^([01]\d|2[0-3]):(00|30)$/

const TIME_OPTIONS = Array.from({ length: 48 }, (_, idx) => {
  const hh = String(Math.floor(idx / 2)).padStart(2, '0')
  const mm = idx % 2 === 0 ? '00' : '30'
  return `${hh}:${mm}`
})

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')
  } catch {
    return null
  }
}

const initialForm = (user) => ({
  nama: user?.name ?? '',
  identitas: '',
  email: user?.email ?? '',
  telepon: '',
  unit: '',
  kegiatan: '',
  tanggalMulai: todayISO(),
  tanggalSelesai: todayISO(),
  jamMulai: '08:00',
  jamSelesai: '12:00',
  jumlahPeserta: '30',
  catatan: '',
  setuju: false,
})

export default function BookingForm() {
  const { rooms, totalRooms, removeRoom, clearRooms } = useBooking()
  const location = useLocation()
  const navigate = useNavigate()
  const token = localStorage.getItem('token')

  const [form, setForm] = useState(() => initialForm(readStoredUser()))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const [approvedSlots, setApprovedSlots] = useState([])

  usePageSeo({
    title: 'Formulir Pengajuan Peminjaman',
    description:
      'Lengkapi data kegiatan, tanggal, dan jam peminjaman ruangan lintas fakultas di Undiksha.',
  })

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

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const validate = () => {
    const next = {}
    const today = todayISO()

    if (form.nama.trim().length < 3) {
      next.nama = 'Nama lengkap peminjam minimal 3 karakter.'
    }
    if (form.identitas.trim().length < 5) {
      next.identitas = 'NIM / NIP / nomor identitas wajib diisi (minimal 5 karakter).'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Format email tidak valid.'
    }
    if (!/^[0-9+\-\s]{9,16}$/.test(form.telepon.trim())) {
      next.telepon = 'Nomor WhatsApp / telepon harus 9–16 digit angka.'
    }
    if (form.unit.trim().length < 2) {
      next.unit = 'Unit / organisasi / fakultas pengaju wajib diisi.'
    }
    if (form.kegiatan.trim().length < 5) {
      next.kegiatan = 'Nama kegiatan / keperluan minimal 5 karakter.'
    }
    if (!form.tanggalMulai) {
      next.tanggalMulai = 'Tanggal mulai wajib dipilih.'
    } else if (form.tanggalMulai < today) {
      next.tanggalMulai = 'Tanggal mulai tidak boleh sebelum hari ini.'
    }
    if (!form.tanggalSelesai) {
      next.tanggalSelesai = 'Tanggal selesai wajib dipilih.'
    } else if (form.tanggalMulai && form.tanggalSelesai < form.tanggalMulai) {
      next.tanggalSelesai = 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.'
    }
    if (!form.jamMulai || !HALF_HOUR_REGEX.test(form.jamMulai)) {
      next.jamMulai = 'Jam mulai wajib dipilih (menit 00 atau 30).'
    }
    if (!form.jamSelesai || !HALF_HOUR_REGEX.test(form.jamSelesai)) {
      next.jamSelesai = 'Jam selesai wajib dipilih (menit 00 atau 30).'
    } else if (form.jamMulai && form.jamSelesai <= form.jamMulai) {
      next.jamSelesai = 'Jam selesai harus lebih akhir daripada jam mulai.'
    } else if (conflictingSlot) {
      const roomNames = (conflictingSlot.rooms ?? []).map((r) => r.name).join(', ') || 'Ruangan'
      next.jamMulai = `${roomNames} sudah dibooking dan disetujui pukul ${conflictingSlot.start_time}–${conflictingSlot.end_time}.`
    }

    const peserta = Number(form.jumlahPeserta)
    if (!Number.isInteger(peserta) || peserta < 1) {
      next.jumlahPeserta = 'Jumlah peserta harus berupa bilangan bulat minimal 1.'
    } else if (capacityStats.total > 0 && peserta > capacityStats.total) {
      next.jumlahPeserta = `Jumlah peserta (${peserta}) melebihi total kapasitas ruangan dipilih (${capacityStats.total} orang).`
    }

    if (!form.setuju) {
      next.setuju = 'Anda harus menyetujui ketentuan peminjaman ruangan kampus.'
    }

    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')
    if (rooms.length === 0) return
    if (!validate()) return

    setSubmitting(true)
    try {
      const res = await api.post(
        apiPath('/bookings'),
        {
          room_ids: rooms.map((r) => r.room_id),
          borrower_name: form.nama.trim(),
          identity_number: form.identitas.trim(),
          email: form.email.trim(),
          phone: form.telepon.trim(),
          unit: form.unit.trim(),
          activity_name: form.kegiatan.trim(),
          start_date: form.tanggalMulai,
          end_date: form.tanggalSelesai,
          start_time: form.jamMulai,
          end_time: form.jamSelesai,
          participants: Number(form.jumlahPeserta),
          notes: form.catatan.trim() || null,
        },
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

  // Tampilan Bukti Pengajuan Berhasil
  if (receipt) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckIcon className="size-7" />
            </div>
            <span className="mt-4 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              Kode Pengajuan: {receipt.code}
            </span>
            <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Pengajuan Peminjaman Tercatat
            </h1>
            <p className="mt-2 max-w-lg text-sm text-slate-600">
              Ringkasan permohonan peminjaman ruangan Anda telah dibuat. Simpan kode pengajuan di atas
              untuk konfirmasi ke admin gedung fakultas terkait.
            </p>
          </div>

          <div className="mt-8 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-500">Peminjam</p>
              <p className="font-bold text-slate-900">{receipt.applicant.nama}</p>
              <p className="text-xs text-slate-600">
                {receipt.applicant.identitas} · {receipt.applicant.unit}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Kontak</p>
              <p className="font-semibold text-slate-900">{receipt.applicant.email}</p>
              <p className="text-xs text-slate-600">{receipt.applicant.telepon}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Nama Kegiatan</p>
              <p className="font-bold text-slate-900">{receipt.applicant.kegiatan}</p>
              <p className="text-xs text-slate-600">{receipt.applicant.jumlahPeserta} peserta</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Jadwal Pemakaian</p>
              <p className="font-semibold text-slate-900">
                {receipt.applicant.tanggalMulai} s.d. {receipt.applicant.tanggalSelesai}
              </p>
              <p className="text-xs text-slate-600">
                Pukul {receipt.applicant.jamMulai} – {receipt.applicant.jamSelesai} WITA
              </p>
            </div>
          </div>

          <div className="mt-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Ruangan yang Diajukan ({receipt.bookedRooms.length})
            </h2>
            <ul className="mt-3 space-y-2">
              {receipt.bookedRooms.map((room) => (
                <li
                  key={room.room_id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-bold text-slate-900">{room.name}</p>
                    <p className="text-xs text-slate-500">
                      {room.faculty?.name} · {room.faculty?.building}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {room.capacity} org
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cetak Ringkasan
            </button>
            <Link
              to="/"
              className="rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
            >
              Kembali ke Katalog Ruangan
            </Link>
          </div>
        </div>
      </div>
    )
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
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Belum ada ruangan di daftar pilihan
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Pilih minimal satu ruangan dari katalog fakultas terlebih dahulu sebelum mengisi formulir
            peminjaman.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            Pilih Ruangan
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          {/* Kolom Kiri: Form Peminjam */}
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
              <div>
                <label htmlFor="bf-nama" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Nama Lengkap <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bf-nama"
                  type="text"
                  value={form.nama}
                  onChange={(e) => updateField('nama', e.target.value)}
                  placeholder="Nama penanggung jawab"
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm ${
                    errors.nama ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                {errors.nama && <p className="mt-1 text-xs font-medium text-rose-600">{errors.nama}</p>}
              </div>

              <div>
                <label htmlFor="bf-identitas" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  NIM / NIP <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bf-identitas"
                  type="text"
                  value={form.identitas}
                  onChange={(e) => updateField('identitas', e.target.value)}
                  placeholder="Contoh: 2215051001"
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm ${
                    errors.identitas ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                {errors.identitas && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.identitas}</p>
                )}
              </div>

              <div>
                <label htmlFor="bf-email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Email Aktif <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bf-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="nama@undiksha.ac.id"
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm ${
                    errors.email ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                {errors.email && <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="bf-telepon" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  No. WhatsApp / HP <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bf-telepon"
                  type="tel"
                  value={form.telepon}
                  onChange={(e) => updateField('telepon', e.target.value)}
                  placeholder="081234567890"
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm ${
                    errors.telepon ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                {errors.telepon && <p className="mt-1 text-xs font-medium text-rose-600">{errors.telepon}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="bf-unit" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Organisasi / Unit / Fakultas Asal <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bf-unit"
                  type="text"
                  value={form.unit}
                  onChange={(e) => updateField('unit', e.target.value)}
                  placeholder="Contoh: BEM FTK / HMJ Teknik Informatika"
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm ${
                    errors.unit ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                {errors.unit && <p className="mt-1 text-xs font-medium text-rose-600">{errors.unit}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="bf-kegiatan" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Nama Kegiatan / Keperluan <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bf-kegiatan"
                  type="text"
                  value={form.kegiatan}
                  onChange={(e) => updateField('kegiatan', e.target.value)}
                  placeholder="Contoh: Seminar Nasional Teknologi Pendidikan"
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm ${
                    errors.kegiatan ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                {errors.kegiatan && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.kegiatan}</p>
                )}
              </div>

              <div>
                <label htmlFor="bf-tgl-mulai" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Tanggal Mulai <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bf-tgl-mulai"
                  type="date"
                  min={todayISO()}
                  value={form.tanggalMulai}
                  onChange={(e) => updateField('tanggalMulai', e.target.value)}
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm ${
                    errors.tanggalMulai ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                {errors.tanggalMulai && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.tanggalMulai}</p>
                )}
              </div>

              <div>
                <label htmlFor="bf-tgl-selesai" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Tanggal Selesai <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bf-tgl-selesai"
                  type="date"
                  min={form.tanggalMulai || todayISO()}
                  value={form.tanggalSelesai}
                  onChange={(e) => updateField('tanggalSelesai', e.target.value)}
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm ${
                    errors.tanggalSelesai ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                {errors.tanggalSelesai && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.tanggalSelesai}</p>
                )}
              </div>

              <div>
                <label htmlFor="bf-jam-mulai" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Jam Mulai <span className="text-rose-600">*</span>
                </label>
                <select
                  id="bf-jam-mulai"
                  value={form.jamMulai}
                  onChange={(e) => {
                    updateField('jamMulai', e.target.value)
                    setErrors((prev) => {
                      if (!prev.jamSelesai) return prev
                      const next = { ...prev }
                      delete next.jamSelesai
                      return next
                    })
                  }}
                  className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm ${
                    errors.jamMulai ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {errors.jamMulai && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.jamMulai}</p>
                )}
              </div>

              <div>
                <label htmlFor="bf-jam-selesai" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Jam Selesai <span className="text-rose-600">*</span>
                </label>
                <select
                  id="bf-jam-selesai"
                  value={form.jamSelesai}
                  onChange={(e) => {
                    updateField('jamSelesai', e.target.value)
                    setErrors((prev) => {
                      if (!prev.jamMulai) return prev
                      const next = { ...prev }
                      delete next.jamMulai
                      return next
                    })
                  }}
                  className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm ${
                    errors.jamSelesai ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {errors.jamSelesai && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.jamSelesai}</p>
                )}
              </div>

              {approvedSlots.length > 0 && (
                <div
                  className={`sm:col-span-2 rounded-xl border p-3.5 text-xs ${
                    conflictingSlot
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <p className="font-bold">
                    {conflictingSlot
                      ? 'Jadwal yang Anda pilih bentrok dengan booking yang sudah disetujui:'
                      : 'Jadwal yang sudah terisi (disetujui admin) pada tanggal dipilih:'}
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4">
                    {approvedSlots.map((slot) => (
                      <li key={slot.booking_id}>
                        <strong>{(slot.rooms ?? []).map((r) => r.name).join(', ')}</strong>:{' '}
                        {slot.start_date === slot.end_date
                          ? slot.start_date
                          : `${slot.start_date} s.d. ${slot.end_date}`}{' '}
                        pukul {slot.start_time} – {slot.end_time}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="sm:col-span-2">
                <label htmlFor="bf-peserta" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Perkiraan Jumlah Peserta <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bf-peserta"
                  type="number"
                  min="1"
                  value={form.jumlahPeserta}
                  onChange={(e) => updateField('jumlahPeserta', e.target.value)}
                  className={`w-full rounded-lg border px-3.5 py-2 text-sm ${
                    errors.jumlahPeserta ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Total kapasitas gabungan ruangan dipilih: {capacityStats.total} orang.
                </p>
                {errors.jumlahPeserta && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.jumlahPeserta}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="bf-catatan" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Kebutuhan Tambahan / Catatan (opsional)
                </label>
                <textarea
                  id="bf-catatan"
                  rows="3"
                  value={form.catatan}
                  onChange={(e) => updateField('catatan', e.target.value)}
                  placeholder="Contoh: Butuh tambahan mikrofon nirkabel atau akses gedung di hari Sabtu."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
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

          {/* Kolom Kanan: Ringkasan Ruangan Dipilih */}
          <aside className="space-y-4 lg:col-span-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Ringkasan Ruangan ({totalRooms})
                </h2>
                <Link to="/" className="text-xs font-semibold text-brand-800 hover:underline">
                  + Tambah
                </Link>
              </div>

              <ul className="mt-4 space-y-3">
                {rooms.map((room) => {
                  const theme = facultyTheme[room.faculty?.code] ?? defaultFacultyTheme
                  const logo = room.faculty?.logo ?? facultyLogos[room.faculty?.code]
                  return (
                    <li
                      key={room.room_id}
                      className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"
                    >
                      <div
                        className="flex size-12 shrink-0 items-center justify-center rounded-lg p-1"
                        style={{ backgroundColor: theme.bg, color: theme.fg }}
                      >
                        {logo ? (
                          <img src={logo} alt={room.faculty?.code} className="size-full object-contain" />
                        ) : (
                          <span className="font-display text-xs font-bold">{room.faculty?.code}</span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-900">{room.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {room.faculty?.code} · {room.faculty?.building}
                        </p>
                        <p className="mt-1 text-xs font-medium text-slate-600">
                          {room.category?.category ?? room.category?.name} · {room.capacity} orang
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeRoom(room.room_id)}
                        aria-label={`Hapus ${room.name}`}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <TrashIcon className="size-4" />
                      </button>
                    </li>
                  )
                })}
              </ul>

              <div className="mt-5 space-y-2 rounded-xl bg-brand-50 p-4 text-xs text-brand-950">
                <div className="flex justify-between">
                  <span>Total ruangan dipilih</span>
                  <strong className="tabular-nums">{totalRooms} ruangan</strong>
                </div>
                <div className="flex justify-between">
                  <span>Kapasitas ruangan terkecil</span>
                  <strong className="tabular-nums">{capacityStats.min} orang</strong>
                </div>
                <div className="flex justify-between">
                  <span>Total kapasitas gabungan</span>
                  <strong className="tabular-nums">{capacityStats.total} orang</strong>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
