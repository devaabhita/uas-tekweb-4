import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import undikshaLogo from '../../assets/logos/undiksha.png'
import { API_URL, api } from '../../utils/api.js'
import { APP_NAME } from '../../utils/constants.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const existingToken = localStorage.getItem('token')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (existingToken) {
    return <Navigate to="/admin" replace />
  }

  const fromPath = location.state?.from?.pathname || '/admin'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      setError('Email dan kata sandi wajib diisi.')
      return
    }

    setSubmitting(true)
    try {
      const response = await api.post(apiPath('/login'), {
        email: trimmedEmail,
        password,
      })

      const data = response.data ?? {}
      const token = data.token
      const user = data.user ?? null
      const role = data.role ?? user?.role ?? ''
      const faculty = data.faculty ?? user?.faculty ?? null

      if (!token || !role) {
        setError('Respons login dari server tidak lengkap.')
        return
      }

      localStorage.setItem('token', token)
      localStorage.setItem('role', role)
      localStorage.setItem('faculty', JSON.stringify(faculty))
      localStorage.setItem('user', JSON.stringify(user))

      navigate(fromPath.startsWith('/admin') ? fromPath : '/admin', { replace: true })
    } catch (err) {
      const apiMsg =
        err.response?.data?.errors?.email?.[0] ||
        err.response?.data?.message ||
        'Gagal terhubung ke server. Pastikan backend Laravel sedang berjalan.'
      setError(
        apiMsg === 'Invalid credentials.'
          ? 'Email atau kata sandi tidak sesuai.'
          : apiMsg,
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      <div className="border-b-4 border-accent-500 bg-brand-800 px-4 py-4 text-white sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <img src={undikshaLogo} alt="Logo Undiksha" width="38" height="38" className="size-9" />
            <div>
              <p className="font-display text-base font-bold leading-tight">{APP_NAME}</p>
              <p className="text-xs text-brand-200">Portal Pengelola Ruangan Undiksha</p>
            </div>
          </Link>
          <Link
            to="/"
            className="rounded-lg border border-white/25 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            Katalog Publik
          </Link>
        </div>
      </div>

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-brand-50 p-2.5">
                <img src={undikshaLogo} alt="" className="size-full object-contain" />
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-900">Masuk Panel Admin</h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Gunakan akun Admin Fakultas atau Admin Rektorat untuk mengelola ruangan.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Email Kampus
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin.ftk@kampus.test"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                  required
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="login-password" className="text-sm font-semibold text-slate-700">
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-xs font-semibold text-brand-800 hover:underline"
                  >
                    {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                </div>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 w-full rounded-lg bg-brand-800 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-900 disabled:cursor-not-allowed disabled:bg-brand-400"
              >
                {submitting ? 'Memproses login...' : 'Masuk ke Dashboard'}
              </button>
            </form>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
              <p className="font-semibold text-slate-800">Info akses role:</p>
              <ul className="mt-1.5 space-y-1">
                <li>
                  <span className="font-semibold text-brand-900">Admin Rektorat:</span> kelola master 8
                  fakultas dan seluruh ruangan lintas gedung.
                </li>
                <li>
                  <span className="font-semibold text-brand-900">Admin Fakultas:</span> kelola ruangan
                  khusus di gedung fakultas masing-masing.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
