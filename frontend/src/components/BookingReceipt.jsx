import { Link } from 'react-router-dom'
import { CheckIcon } from './Icons.jsx'

export default function BookingReceipt({ receipt }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 print:max-w-none print:px-0 print:py-0">
      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 print:hidden">
            <CheckIcon className="size-7" />
          </div>
          <span className="mt-4 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 print:mt-0">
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

        <div className="mt-8 flex flex-wrap justify-center gap-3 print:hidden">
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
