import { useEffect, useState } from 'react'
import { Navigate, Outlet, useNavigate } from 'react-router-dom'
import Sidebar from '../components/Sidebar.jsx'
import { useBooking } from '../utils/BookingContext.jsx'
import { API_URL, api } from '../utils/api.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)

function readStoredJson(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export default function AdminLayout() {
  const navigate = useNavigate()
  const { clearRooms } = useBooking()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('admin_sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })

  const [token, setToken] = useState(() => localStorage.getItem('token'))
  const [role, setRole] = useState(() => localStorage.getItem('role') || '')
  const [faculty, setFaculty] = useState(() => readStoredJson('faculty', null))
  const [user, setUser] = useState(() => readStoredJson('user', null))

  const toggleDesktopSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('admin_sidebar_collapsed', String(next))
      } catch {
        // Abaikan jika penyimpanan lokal diblokir.
      }
      return next
    })
  }

  // Sinkronkan profil terbaru dari server bila token ada.
  useEffect(() => {
    if (!token) return
    let active = true

    api
      .get(apiPath('/profile'), {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (!active || !res.data) return
        const profile = res.data
        const nextRole = profile.role ?? ''
        const nextFaculty = profile.faculty ?? null

        setUser(profile)
        if (nextRole) setRole(nextRole)
        setFaculty(nextFaculty)

        localStorage.setItem('user', JSON.stringify(profile))
        if (nextRole) localStorage.setItem('role', nextRole)
        localStorage.setItem('faculty', JSON.stringify(nextFaculty))
      })
      .catch((err) => {
        if (!active) return
        if (err.response?.status === 401) {
          localStorage.removeItem('token')
          localStorage.removeItem('role')
          localStorage.removeItem('faculty')
          localStorage.removeItem('user')
          clearRooms()
          setToken(null)
        }
      })

    return () => {
      active = false
    }
  }, [token, clearRooms])

  if (!token) {
    return <Navigate to="/login" replace />
  }

  if (role && role !== 'rektorat' && role !== 'admin_fakultas') {
    return <Navigate to="/" replace />
  }

  const handleLogout = async () => {
    try {
      await api.post(
        apiPath('/logout'),
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      )
    } catch {
      // Tetap bersihkan sesi lokal jika server tidak merespons atau token sudah kedaluwarsa.
    } finally {
      localStorage.removeItem('token')
      localStorage.removeItem('role')
      localStorage.removeItem('faculty')
      localStorage.removeItem('user')
      clearRooms()
      setToken(null)
      navigate('/login', { replace: true })
    }
  }

  const isRektorat = role === 'rektorat'

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900">
      <Sidebar
        role={role}
        faculty={faculty}
        user={user}
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={toggleDesktopSidebar}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            {/* Tombol buka drawer di layar kecil */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-5" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
              </svg>
            </button>

            {/* Tombol buka/tutup sidebar di desktop */}
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              aria-label={sidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'}
              title={sidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'}
              className="hidden rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="size-5" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M9 4v16" />
              </svg>
            </button>

            <div>
              <p className="text-xs font-medium text-slate-500">
                {isRektorat ? 'Panel Super Admin Rektorat' : `Panel Admin ${faculty?.name ?? 'Fakultas'}`}
              </p>
              <p className="font-display text-sm font-bold text-slate-900 sm:text-base">
                {isRektorat ? 'Manajemen Ruangan & Fakultas' : (faculty?.building ?? 'Kelola Gedung Fakultas')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={[
                'hidden rounded-full px-3 py-1 text-xs font-semibold sm:inline-flex',
                isRektorat
                  ? 'bg-brand-50 text-brand-900'
                  : 'bg-amber-50 text-amber-900',
              ].join(' ')}
            >
              {isRektorat ? 'Rektorat' : `Admin ${faculty?.code ?? 'Fakultas'}`}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
            >
              Keluar
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet context={{ token, role, faculty, user }} />
        </main>
      </div>
    </div>
  )
}
