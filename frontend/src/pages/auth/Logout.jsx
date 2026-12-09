import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../utils/useAuth.js'
import { useBooking } from '../../utils/BookingContext.jsx'
import { usePageSeo } from '../../utils/usePageSeo.js'

export default function Logout() {
  const navigate = useNavigate()
  const { isAuthenticated, user, logout } = useAuth()
  const { clearRooms } = useBooking()
  const [submitting, setSubmitting] = useState(false)

  usePageSeo({
    title: 'Keluar Akun',
    description: 'Akhiri sesi masuk Ruang Kampus Undiksha.',
    noIndex: true,
  })

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  const handleLogout = async () => {
    setSubmitting(true)
    await logout()
    clearRooms()
    navigate('/login', { replace: true })
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <h1 className="font-display text-2xl font-extrabold text-slate-900">Keluar dari Akun?</h1>
        <p className="mt-2 text-sm text-slate-600">
          {user?.name
            ? `Anda sedang masuk sebagai ${user.name} (${user.email}).`
            : 'Token sesi Anda di browser ini akan dihapus.'}
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            disabled={submitting}
            onClick={handleLogout}
            className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
          >
            {submitting ? 'Memproses...' : 'Log Out'}
          </button>
          <Link
            to="/"
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </Link>
        </div>
      </div>
    </div>
  )
}
