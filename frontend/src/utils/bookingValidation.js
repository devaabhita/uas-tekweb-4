export const todayISO = () => new Date().toISOString().split('T')[0]

export const HALF_HOUR_REGEX = /^([01]\d|2[0-3]):(00|30)$/

export const TIME_OPTIONS = Array.from({ length: 48 }, (_, idx) => {
  const hh = String(Math.floor(idx / 2)).padStart(2, '0')
  const mm = idx % 2 === 0 ? '00' : '30'
  return `${hh}:${mm}`
})

export function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')
  } catch {
    return null
  }
}

export const initialBookingForm = (user) => ({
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

export function validateBookingForm(form, capacityTotal, conflictingSlot) {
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
  } else if (capacityTotal > 0 && peserta > capacityTotal) {
    next.jumlahPeserta = `Jumlah peserta (${peserta}) melebihi total kapasitas ruangan dipilih (${capacityTotal} orang).`
  }

  if (!form.setuju) {
    next.setuju = 'Anda harus menyetujui ketentuan peminjaman ruangan kampus.'
  }

  return next
}

export function buildBookingPayload(form, rooms) {
  return {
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
  }
}
