import { Link } from 'react-router-dom'
import {
  formatRoomAvailabilitySummary,
  getLayoutLabel,
  getRoomDetailPath,
} from '../../utils/roomHelpers.js'

const QUICK_PROMPTS = [
  'Cari ruang rapat untuk 20 orang ada proyektor dan AC',
  'Butuh aula kapasitas minimal 150 orang',
  'Lab komputer lantai 2 dengan Wi-Fi',
]

export default function ChatMessageList({
  messages,
  sending,
  isSelected,
  onAddRoom,
  onRemoveRoom,
  onQuickPrompt,
  messagesEndRef,
}) {
  return (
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
                          onClick={() => onRemoveRoom(room.room_id)}
                          className="rounded-lg border border-brand-700 bg-brand-50 px-2.5 py-1 font-semibold text-brand-900 hover:bg-brand-100"
                        >
                          Dipilih ✓
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddRoom(room)}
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
                onClick={() => onQuickPrompt(prompt)}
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
  )
}
