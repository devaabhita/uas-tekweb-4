import { Link, NavLink } from 'react-router-dom'
import undikshaLogo from '../assets/logos/undiksha.png'
import { useBooking } from '../utils/BookingContext.jsx'
import { APP_NAME } from '../utils/constants.js'

const linkClass = ({ isActive }) =>
  [
    'inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 sm:px-3 text-sm font-semibold transition-colors',
    isActive
      ? 'bg-brand-50 text-brand-900'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  ].join(' ')

export default function Navbar() {
  const { totalRooms } = useBooking()

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <nav
        aria-label="Navigasi utama"
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8"
      >
        <Link to="/" className="flex items-center gap-2 sm:gap-3">
          <img src={undikshaLogo} alt="Logo Undiksha" width="40" height="40" className="size-10" />
          <span className="leading-tight">
            <span className="block whitespace-nowrap font-display text-base font-bold sm:text-lg tracking-tight text-brand-800">
              {APP_NAME}
            </span>
            <span className="hidden text-xs font-medium text-slate-500 sm:block">
              Universitas Pendidikan Ganesha
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-0.5 sm:gap-1">
          {/* Di HP, logo di kiri sudah menjadi tombol ke beranda */}
          <NavLink to="/" end className={(state) => `${linkClass(state)} max-sm:hidden`}>
            Ruangan
          </NavLink>
          <NavLink to="/booking" className={linkClass}>
            <span className="sm:hidden">Booking</span>
            <span className="hidden sm:inline">Daftar booking</span>
            <span
              aria-label={`${totalRooms} ruangan dipilih`}
              className={[
                'inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums',
                totalRooms > 0 ? 'bg-gold text-brand-950' : 'bg-slate-100 text-slate-500',
              ].join(' ')}
            >
              {totalRooms}
            </span>
          </NavLink>
        </div>
      </nav>
    </header>
  )
}
