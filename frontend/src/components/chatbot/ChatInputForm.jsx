import { SendIcon, StopIcon } from '../Icons.jsx'

export default function ChatInputForm({
  inputRef,
  input,
  onChange,
  sending,
  onSubmit,
  onStop,
}) {
  return (
    <form onSubmit={onSubmit} className="border-t border-slate-200 bg-white p-3">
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
          onChange={(e) => onChange(e.target.value)}
          disabled={sending}
          placeholder="Misal: Ruang rapat 20 orang ada AC & proyektor..."
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-700/20"
        />
        {sending ? (
          <button
            type="button"
            onClick={onStop}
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
  )
}
