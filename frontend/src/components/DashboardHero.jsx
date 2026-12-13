import undikshaLogo from '../assets/logos/undiksha.png'
import { ChatIcon } from './Icons.jsx'
import { openRoomChatbot } from '../utils/chatbotBridge.js'

export default function DashboardHero({ query, onQueryChange }) {
  return (
    <section className="relative overflow-hidden border-b-4 border-accent-500 bg-brand-800 text-white">
      <img
        src={undikshaLogo}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 top-1/2 hidden size-56 -translate-y-1/2 lg:block xl:right-20"
      />
      <div className="relative mx-auto max-w-7xl px-3 py-3.5 sm:px-6 sm:py-10 lg:px-8">
        <h1 className="max-w-2xl text-lg font-extrabold leading-snug tracking-tight sm:text-4xl">
          Pilih ruangan untuk kegiatanmu
        </h1>
        <p className="mt-1 line-clamp-1 max-w-xl text-xs text-brand-100 sm:mt-3 sm:line-clamp-none sm:text-base">
          Telusuri laboratorium, ruang kelas, ruang rapat, dan aula dari seluruh fakultas, lalu
          kumpulkan yang kamu butuhkan dalam satu daftar booking.
        </p>

        <div className="mt-3 flex max-w-3xl flex-row items-center gap-2 sm:mt-6 sm:gap-3">
          <div className="min-w-0 flex-1">
            <label htmlFor="cari" className="sr-only">
              Cari ruangan
            </label>
            <input
              id="cari"
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Cari nama ruangan, fakultas, atau gedung"
              className="w-full rounded-lg bg-white px-3 py-2 text-xs text-slate-900 shadow-lg shadow-black/10 placeholder:text-slate-400 sm:rounded-xl sm:px-5 sm:py-4 sm:text-base"
            />
          </div>

          <button
            type="button"
            onClick={() => openRoomChatbot(query.trim())}
            aria-label="Cari via Chatbot AI"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-brand-900/70 px-3 py-2 text-xs font-bold text-white shadow-lg shadow-black/10 transition-colors hover:bg-brand-900 sm:gap-2 sm:rounded-xl sm:px-5 sm:py-4 sm:text-sm"
          >
            <ChatIcon className="size-4 text-gold sm:size-5" />
            <span className="sm:hidden">AI</span>
            <span className="hidden sm:inline">Cari via Chatbot AI</span>
          </button>
        </div>
      </div>
    </section>
  )
}
