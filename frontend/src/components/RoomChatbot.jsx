import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChatIcon, SendIcon, StopIcon, XIcon } from './Icons.jsx'
import { useBooking } from '../utils/BookingContext.jsx'
import { api, apiPath, apiUrl } from '../utils/api.js'
import { CHATBOT_OPEN_EVENT } from '../utils/chatbotBridge.js'
import { streamSsePost } from '../utils/sseClient.js'
import {
  formatRoomAvailabilitySummary,
  getLayoutLabel,
  getRoomDetailPath,
} from '../utils/roomHelpers.js'

const QUICK_PROMPTS = [
  'Cari ruang rapat untuk 20 orang ada proyektor dan AC',
  'Butuh aula kapasitas minimal 150 orang',
  'Lab komputer lantai 2 dengan Wi-Fi',
]

const INITIAL_BOT_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Halo! Ketik kriteria ruangan yang Anda cari — misalnya jumlah peserta, kategori (lab/kelas/rapat/aula), fakultas, lantai, fasilitas, atau jam pemakaian.',
  recommendations: [],
}

export default function RoomChatbot() {
  const { addRoom, removeRoom, isSelected } = useBooking()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([INITIAL_BOT_MESSAGE])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const messagesRef = useRef(messages)
  const sendingRef = useRef(sending)
  const abortControllerRef = useRef(null)

  useEffect(() => {
    messagesRef.current = messages
    sendingRef.current = sending
  }, [messages, sending])

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, open, sending])

  useEffect(() => {
    if (open) {
      inputRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    setMessages((prev) =>
      prev.map((msg) =>
        msg.isStreaming
          ? {
              ...msg,
              isStreaming: false,
              content: msg.content || 'Generasi jawaban dihentikan.',
            }
          : msg,
      ),
    )
    setSending(false)
  }, [])

  const updateBotMessage = useCallback((botId, updater) => {
    setMessages((prev) => prev.map((msg) => (msg.id === botId ? updater(msg) : msg)))
  }, [])

  const sendMessage = useCallback(
    async (rawText) => {
      const text = rawText.trim()
      if (!text || sendingRef.current) return

      const now = Date.now()
      const userMsg = {
        id: `user-${now}`,
        role: 'user',
        content: text,
      }
      const botId = `bot-${now + 1}`
      const placeholderBotMsg = {
        id: botId,
        role: 'assistant',
        content: '',
        recommendations: [],
        isStreaming: true,
      }

      const historyPayload = messagesRef.current
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }))

      const controller = new AbortController()
      abortControllerRef.current = controller

      setMessages((prev) => [...prev, userMsg, placeholderBotMsg])
      setInput('')
      setSending(true)

      try {
        await streamSsePost(
          apiUrl('/ai/chat-stream'),
          { message: text, history: historyPayload },
          {
            signal: controller.signal,
            onDelta: (deltaText) => {
              if (!deltaText) return
              updateBotMessage(botId, (msg) => ({
                ...msg,
                content: `${msg.content}${deltaText}`,
              }))
            },
            onMeta: (meta) => {
              updateBotMessage(botId, (msg) => ({
                ...msg,
                content: msg.content || meta?.reply || 'Berikut hasil pencarian ruangan yang sesuai.',
                recommendations: Array.isArray(meta?.recommendations) ? meta.recommendations : [],
              }))
            },
            onDone: () => {
              updateBotMessage(botId, (msg) => ({
                ...msg,
                isStreaming: false,
              }))
            },
            onError: (errMsg) => {
              updateBotMessage(botId, (msg) => ({
                ...msg,
                isStreaming: false,
                isError: true,
                content: msg.content ? `${msg.content}\n\n(${errMsg})` : errMsg,
              }))
            },
          },
        )
      } catch (err) {
        if (err?.name === 'AbortError') {
          updateBotMessage(botId, (msg) => ({
            ...msg,
            isStreaming: false,
            content: msg.content || 'Generasi jawaban dihentikan.',
          }))
          return
        }

        // Fallback ke endpoint non-stream jika environment/proxy memblokir SSE.
        try {
          const { data } = await api.post(apiPath('/ai/chat'), {
            message: text,
            history: historyPayload,
          })
          updateBotMessage(botId, () => ({
            id: botId,
            role: 'assistant',
            content: data?.reply || 'Berikut hasil pencarian ruangan yang sesuai.',
            recommendations: Array.isArray(data?.recommendations) ? data.recommendations : [],
            isStreaming: false,
          }))
        } catch (fallbackErr) {
          const fallbackText =
            fallbackErr?.response?.data?.message ||
            err?.message ||
            'Maaf, asisten AI belum dapat merespons. Pastikan server backend berjalan lalu coba lagi.'
          updateBotMessage(botId, () => ({
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: fallbackText,
            recommendations: [],
            isError: true,
            isStreaming: false,
          }))
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null
        }
        setSending(false)
      }
    },
    [updateBotMessage],
  )

  useEffect(() => {
    const handleOpenEvent = (event) => {
      setOpen(true)
      const prompt = event?.detail?.prompt
      if (typeof prompt === 'string' && prompt.trim()) {
        sendMessage(prompt)
      }
    }

    window.addEventListener(CHATBOT_OPEN_EVENT, handleOpenEvent)
    return () => window.removeEventListener(CHATBOT_OPEN_EVENT, handleOpenEvent)
  }, [sendMessage])

  const handleSubmit = (e) => {
    e.preventDefault()
    sendMessage(input)
  }

  const handleReset = () => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    setSending(false)
    setMessages([INITIAL_BOT_MESSAGE])
    setInput('')
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end sm:bottom-6 sm:right-6 print:hidden">
      {open && (
        <section
          aria-label="Chatbot Pencari Ruangan AI"
          className="mb-3 flex h-[min(78vh,600px)] w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-brand-900/10 bg-brand-800 px-4 py-3.5 text-white">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-sm font-bold">
                  Chatbot Pencari Ruangan
                </h2>
                <span className="rounded bg-gold px-1.5 py-0.5 text-[10px] font-extrabold text-brand-950">
                  AI
                </span>
              </div>
              <p className="truncate text-xs text-brand-100">
                Ketik kriteria ruangan yang ingin Anda cari
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-100 hover:bg-white/10 hover:text-white"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup chatbot"
                className="rounded-lg p-1.5 text-brand-100 hover:bg-white/10 hover:text-white"
              >
                <XIcon className="size-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={[
                    'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line',
                    msg.role === 'user'
                      ? 'rounded-br-sm bg-brand-800 text-white'
                      : msg.isError
                        ? 'rounded-bl-sm border border-rose-200 bg-rose-50 text-rose-800'
                        : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800 shadow-xs',
                  ].join(' ')}
                >
                  {msg.content ? (
                    <p>
                      {msg.content}
                      {msg.isStreaming && (
                        <span
                          aria-hidden="true"
                          className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-brand-700 align-middle"
                        />
                      )}
                    </p>
                  ) : (
                    <p className="text-xs font-medium text-slate-500">
                      Sedang mencarikan ruangan yang cocok...
                    </p>
                  )}
                </div>

                {msg.recommendations?.length > 0 && (
                  <ul className="mt-2 w-full space-y-2">
                    {msg.recommendations.map((room) => {
                      const selected = isSelected(room.room_id)
                      return (
                        <li
                          key={room.room_id}
                          className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <Link
                                to={getRoomDetailPath(room)}
                                state={{ room }}
                                className="block truncate text-sm font-bold text-slate-900 hover:text-brand-800 hover:underline"
                              >
                                {room.name}
                              </Link>
                              <p className="mt-0.5 text-slate-600">
                                {room.faculty?.code ?? '-'} · {room.faculty?.building ?? '-'} · Lt.{' '}
                                {room.floor ?? '-'}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 font-bold text-brand-900 tabular-nums">
                              {room.capacity} org
                            </span>
                          </div>

                          <p className="mt-1.5 text-[11px] text-slate-500">
                            {room.category?.category ?? 'Ruangan'} · {getLayoutLabel(room.layout_type)}
                            {room.facilities ? ` · ${room.facilities}` : ''}
                          </p>

                          <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                            {formatRoomAvailabilitySummary(room)}
                          </p>

                          {room.reason && (
                            <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-slate-700">
                              {room.reason}
                            </p>
                          )}

                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                            <Link
                              to={getRoomDetailPath(room)}
                              state={{ room }}
                              className="font-semibold text-brand-800 hover:underline"
                            >
                              Lihat detail & jadwal →
                            </Link>

                            {selected ? (
                              <button
                                type="button"
                                onClick={() => removeRoom(room.room_id)}
                                className="rounded-lg border border-brand-700 bg-brand-50 px-2.5 py-1 font-semibold text-brand-900 hover:bg-brand-100"
                              >
                                Dipilih ✓
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => addRoom(room)}
                                className="rounded-lg bg-brand-800 px-2.5 py-1 font-semibold text-white hover:bg-brand-900"
                              >
                                + Pilih
                              </button>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            ))}

            {messages.length === 1 && !sending && (
              <div className="pt-1">
                <p className="mb-1.5 text-[11px] font-semibold text-slate-500">
                  Contoh kriteria yang bisa dicoba:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="rounded-xl border border-brand-200 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-brand-900 transition-colors hover:bg-brand-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-3">
            <div className="flex items-center gap-2">
              <label htmlFor="chatbot-criteria-input" className="sr-only">
                Ketik kriteria ruangan
              </label>
              <input
                ref={inputRef}
                id="chatbot-criteria-input"
                type="text"
                maxLength={1000}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
                placeholder="Misal: Ruang rapat 20 orang ada AC & proyektor..."
                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-700/20"
              />
              {sending ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  aria-label="Hentikan respons AI"
                  title="Hentikan streaming"
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white transition-colors hover:bg-rose-700"
                >
                  <StopIcon className="size-3.5" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Kirim kriteria ke chatbot"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-800 text-white transition-colors hover:bg-brand-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  <SendIcon className="size-4" />
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full bg-brand-800 px-3.5 py-2.5 text-xs font-bold text-white shadow-lg shadow-brand-900/25 transition-transform hover:scale-[1.02] hover:bg-brand-900 sm:gap-2.5 sm:px-4 sm:py-3 sm:text-sm"
      >
        <ChatIcon className="size-4 text-gold sm:size-5" />
        <span>{open ? 'Tutup Asisten AI' : 'Tanya AI Cari Ruangan'}</span>
      </button>
    </div>
  )
}
