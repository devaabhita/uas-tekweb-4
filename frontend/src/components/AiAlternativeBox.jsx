import { useState } from 'react'
import { ChatIcon } from './Icons.jsx'
import { openRoomChatbot } from '../utils/chatbotBridge.js'

// Kotak bantuan AI ketika ruangan hasil filter sedang tidak tersedia:
// mengarahkan user untuk mengetik kriteria ke Chatbot AI.
export default function AiAlternativeBox({ room }) {
  const [criteria, setCriteria] = useState(
    `Carikan ruangan pengganti untuk ${room.name} dengan kapasitas minimal ${room.capacity} orang`,
  )

  const handleAskChatbot = (e) => {
    e.preventDefault()
    if (!criteria.trim()) return
    openRoomChatbot(criteria.trim())
  }

  return (
    <section
      aria-label="Cari ruangan pengganti dengan Chatbot AI"
      className="mb-6 rounded-xl border border-brand-200 bg-brand-50 p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold text-brand-950">Cari ruangan pengganti via Chatbot AI</h2>
        <span className="rounded-md bg-brand-800 px-1.5 py-0.5 text-xs font-bold text-white">
          AI
        </span>
      </div>
      <p className="mt-1 text-sm text-brand-900">
        <strong>{room.name}</strong> sedang tidak tersedia. Ketik atau sesuaikan kriteria ruangan
        yang Anda butuhkan, lalu asisten chatbot akan mencarikan alternatifnya.
      </p>

      <form onSubmit={handleAskChatbot} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <label htmlFor="alt-chatbot-input" className="sr-only">
          Kriteria ruangan pengganti
        </label>
        <input
          id="alt-chatbot-input"
          type="text"
          value={criteria}
          onChange={(e) => setCriteria(e.target.value)}
          placeholder="Contoh: Butuh ruangan minimal 40 orang di FTK dengan proyektor..."
          className="min-w-0 flex-1 rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-900"
        >
          <ChatIcon className="size-4 text-gold" />
          <span>Tanya Chatbot AI</span>
        </button>
      </form>
    </section>
  )
}
