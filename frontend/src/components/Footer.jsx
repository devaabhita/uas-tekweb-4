import undikshaLogo from '../assets/logos/undiksha.png'
import { APP_NAME } from '../utils/constants.js'

export default function Footer() {
  return (
    <footer className="border-t-4 border-accent-500 bg-brand-900 text-brand-100 print:hidden">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <img src={undikshaLogo} alt="" width="44" height="44" className="size-11" />
          <div>
            <p className="font-display text-base font-bold text-white">{APP_NAME}</p>
            <p className="text-sm">Universitas Pendidikan Ganesha</p>
          </div>
        </div>
        <div className="text-sm sm:text-right">
          <p>Peminjaman ruangan dari seluruh fakultas dalam satu tempat.</p>
          <p className="mt-1 text-brand-300">
            © {new Date().getFullYear()} {APP_NAME}
          </p>
        </div>
      </div>
    </footer>
  )
}
