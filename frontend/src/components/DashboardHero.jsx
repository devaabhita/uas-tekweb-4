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
      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <h1 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
          Pilih ruangan untuk kegiatanmu
        </h1>
        <p className="mt-3 max-w-xl text-base text-brand-100">
          Telusuri laboratorium, ruang kelas, ruang rapat, dan aula dari seluruh fakultas, lalu
          kumpulkan yang kamu butuhkan dalam satu daftar booking.
        </p>

        <div className="mt-6 flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <label htmlFor="cari" className="sr-only">
              Cari ruangan
            </label>
            <input
              id="cari"
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Cari nama ruangan, fakultas, atau gedung"
              className="w-full rounded-xl bg-white px-5 py-4 text-base text-slate-900 shadow-lg shadow-black/10 placeholder:text-slate-400"
            />
          </div>

          <button
            type="button"
            onClick={() => openRoomChatbot(query.trim())}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/25 bg-brand-900/70 px-5 py-4 text-sm font-bold text-white shadow-lg shadow-black/10 transition-colors hover:bg-brand-900"
          >
            <ChatIcon className="size-5 text-gold" />
            <span>Cari via Chatbot AI</span>
          </button>
        </div>
      </div>
    </section>
  )
}
