import { Link } from 'react-router-dom'

export default function BookingEmptyNotice() {
  return (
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
  )
}
