import { useEffect, useRef, useState } from 'react'
import { useRoomChatStream } from '../hooks/useRoomChatStream.js'
import { useBooking } from '../utils/BookingContext.jsx'
import { CHATBOT_OPEN_EVENT } from '../utils/chatbotBridge.js'
import { ChatIcon, XIcon } from './Icons.jsx'
import ChatInputForm from './chatbot/ChatInputForm.jsx'
import ChatMessageList from './chatbot/ChatMessageList.jsx'

export default function RoomChatbot() {
  const { addRoom, removeRoom, isSelected } = useBooking()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const { messages, sending, sendMessage, stopStreaming, resetMessages } = useRoomChatStream()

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

  const handleSubmit = async (e) => {
    e.preventDefault()
    const sent = await sendMessage(input)
    if (sent) {
      setInput('')
    }
  }

  const handleReset = () => {
    resetMessages()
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

          <ChatMessageList
            messages={messages}
            sending={sending}
            isSelected={isSelected}
            onAddRoom={addRoom}
            onRemoveRoom={removeRoom}
            onQuickPrompt={(prompt) => sendMessage(prompt)}
            messagesEndRef={messagesEndRef}
          />

          <ChatInputForm
            inputRef={inputRef}
            input={input}
            onChange={setInput}
            sending={sending}
            onSubmit={handleSubmit}
            onStop={stopStreaming}
          />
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
