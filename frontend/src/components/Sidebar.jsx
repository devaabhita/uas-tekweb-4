import { Link, NavLink } from 'react-router-dom'
import undikshaLogo from '../assets/logos/undiksha.png'
import {
  APP_NAME,
  USER_ROLES,
  defaultFacultyTheme,
  facultyLogos,
  facultyTheme,
} from '../utils/constants.js'
import { ArrowLeftIcon, BuildingIcon, ClipboardIcon, XIcon } from './Icons.jsx'

export default function Sidebar({
  role,
  faculty,
  user,
  open,
  collapsed,
  onClose,
  onToggleCollapse,
  onLogout,
}) {
  const isRektorat = role === USER_ROLES.REKTORAT
  const theme = faculty?.code ? (facultyTheme[faculty.code] ?? defaultFacultyTheme) : defaultFacultyTheme
  const logoSrc = faculty?.code ? facultyLogos[faculty.code] : undikshaLogo

  const navClass = ({ isActive }) =>
    [
      'flex items-center rounded-xl py-2.5 text-sm font-semibold transition-colors',
      collapsed ? 'justify-center px-2.5' : 'gap-3 px-3.5',
      isActive
        ? 'bg-brand-800 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    ].join(' ')

  const menuItems = [
    {
      to: '/admin',
      end: true,
      label: 'Ringkasan Panel',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-5 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      ),
    },
    {
      to: '/admin/rooms',
      end: false,
      label: isRektorat ? 'Semua Ruangan' : 'Ruangan Fakultas',
      icon: <ClipboardIcon className="size-5 shrink-0" />,
    },
    ...(isRektorat
      ? [
          {
            to: '/admin/faculties',
            end: false,
            label: 'Master 8 Fakultas',
            icon: <BuildingIcon className="size-5 shrink-0" />,
          },
        ]
      : []),
  ]

  const renderContent = (isMobileDrawer = false) => {
    const compact = collapsed && !isMobileDrawer

    return (
      <div className="flex h-full flex-col bg-white">
        {/* Header Brand + Tombol Buka/Tutup */}
        <div
          className={[
            'flex h-16 items-center border-b border-slate-200',
            compact ? 'justify-center px-2' : 'justify-between px-4',
          ].join(' ')}
        >
          <Link
            to="/admin"
            onClick={onClose}
            title={compact ? APP_NAME : undefined}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <img src={undikshaLogo} alt="Logo Undiksha" width="36" height="36" className="size-9 shrink-0" />
            {!compact && (
              <div className="min-w-0 leading-tight">
                <span className="block truncate font-display text-sm font-bold text-brand-800">{APP_NAME}</span>
                <span className="block truncate text-[11px] font-medium text-slate-500">Panel Pengelola</span>
              </div>
            )}
          </Link>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup menu"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <XIcon className="size-5" />
            </button>
          ) : (
            !compact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Kecilkan sidebar"
                title="Tutup / kecilkan sidebar"
                className="hidden rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="size-5" aria-hidden="true">
                  <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )
          )}
        </div>

        {/* Tombol buka sidebar saat mode ringkas (desktop) */}
        {compact && (
          <div className="hidden justify-center border-b border-slate-100 py-2 lg:flex">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Lebarkan sidebar"
              title="Buka sidebar"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="size-5" aria-hidden="true">
                <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        )}

        {/* Kartu Identitas Role */}
        <div className={compact ? 'border-b border-slate-100 p-2.5' : 'border-b border-slate-100 p-4'}>
          <div
            title={
              compact
                ? `${user?.name ?? 'Administrator'} (${isRektorat ? 'Rektorat' : faculty?.code ?? 'Fakultas'})`
                : undefined
            }
            className={[
              'flex items-center rounded-xl',
              compact ? 'justify-center p-2' : 'gap-3 p-3',
            ].join(' ')}
            style={
              isRektorat
                ? { backgroundColor: '#EEF1FC', color: '#03097D' }
                : { backgroundColor: theme.bg, color: theme.fg }
            }
          >
            {logoSrc && (
              <img
                src={logoSrc}
                alt=""
                className="size-10 shrink-0 rounded-lg bg-white/80 object-contain p-1"
              />
            )}
            {!compact && (
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-800">
                  {isRektorat ? 'Super Admin Rektorat' : `Admin ${faculty?.code ?? 'Fakultas'}`}
                </span>
                <p className="mt-1 truncate text-sm font-bold">{user?.name ?? 'Administrator'}</p>
                <p className="truncate text-xs opacity-85">
                  {isRektorat ? 'Akses Lintas 8 Fakultas' : (faculty?.building ?? faculty?.name ?? 'Gedung Fakultas')}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Navigasi Utama */}
        <nav aria-label="Menu Admin" className="flex-1 space-y-1 p-3">
          {!compact && (
            <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Menu Utama
            </p>
          )}
          {menuItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              title={compact ? item.label : undefined}
              className={({ isActive }) =>
                [
                  navClass({ isActive }),
                  compact ? 'justify-center px-2.5' : 'gap-3 px-3.5',
                ].join(' ')
              }
            >
              {item.icon}
              {!compact && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}

          <div className="pt-4">
            {!compact && (
              <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Pintasan
              </p>
            )}
            <Link
              to="/"
              onClick={onClose}
              title={compact ? 'Lihat Katalog Publik' : undefined}
              className={[
                'flex items-center rounded-xl py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900',
                compact ? 'justify-center px-2.5' : 'gap-3 px-3.5',
              ].join(' ')}
            >
              <ArrowLeftIcon className="size-5 shrink-0" />
              {!compact && <span className="truncate">Lihat Katalog Publik</span>}
            </Link>
          </div>
        </nav>

        {/* Footer Logout */}
        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={onLogout}
            title={compact ? 'Keluar' : undefined}
            aria-label="Keluar"
            className={[
              'flex w-full items-center justify-center rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100',
              compact ? 'px-2' : 'gap-2 px-3.5',
            ].join(' ')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4 shrink-0" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            {!compact && <span>Keluar</span>}
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Sidebar Desktop (bisa buka tutup antara w-72 dan w-20) */}
      <aside
        className={[
          'hidden shrink-0 border-r border-slate-200 bg-white transition-all duration-200 ease-out lg:block',
          collapsed ? 'w-20' : 'w-72',
        ].join(' ')}
      >
        <div className="sticky top-0 h-screen">{renderContent(false)}</div>
      </aside>

      {/* Sidebar Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  )
}
