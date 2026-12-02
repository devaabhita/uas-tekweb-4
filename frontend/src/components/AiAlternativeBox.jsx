import { useRef, useState } from 'react'
import axios from 'axios'
import { rooms as localRooms } from '../utils/data.js'

// Alamat backend Laravel. Bisa diganti lewat VITE_API_URL di file .env.
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

const focusOptions = [
  { value: 'capacity', label: 'Kapasitas' },
  { value: 'facilities', label: 'Fasilitas' },
  { value: 'floor', label: 'Lantai' },
  { value: 'balanced', label: 'Seimbang' },
]

// Respons backend bisa berupa array langsung, { alternatives: [] }, atau { data: [] }.
function parseAlternatives(data) {
  const list = Array.isArray(data) ? data : (data?.alternatives ?? data?.data ?? [])
  return list.map((item) => {
    const local = localRooms.find((r) => r.room_id === item.room_id)
    return {
      id: item.room_id ?? item.id ?? item.name,
      name: item.name ?? local?.name ?? 'Ruangan',
      faculty: item.faculty?.name ?? local?.faculty.name,
      building: item.faculty?.building ?? local?.faculty.building,
      capacity: item.capacity ?? local?.capacity,
      floor: item.floor ?? local?.floor,
      reason: item.reason ?? item.alasan,
    }
  })
}

// Kartu rekomendasi pengganti untuk ruangan yang tidak tersedia.
// Pakai key={room.room_id} saat dipanggil supaya state-nya ter-reset ketika ruangannya berganti.
export default function AiAlternativeBox({ room }) {
  const [focus, setFocus] = useState(null)
  const [status, setStatus] = useState('idle') // idle | loading | done | error
  const [alternatives, setAlternatives] = useState([])
  const latestRequest = useRef(0)

  const handleRecommend = async (selectedFocus) => {
    const requestId = ++latestRequest.current
    setFocus(selectedFocus)
    setStatus('loading')

    try {
      const { data } = await axios.post(`${API_URL}/api/ai/recommend-alternatives`, {
        room_id: room.room_id,
        focus: selectedFocus,
      })
      if (requestId !== latestRequest.current) return
      setAlternatives(parseAlternatives(data))
      setStatus('done')
    } catch {
      if (requestId !== latestRequest.current) return
      setStatus('error')
    }
  }

  return (
    <section
      aria-label="Rekomendasi ruangan pengganti"
      className="mb-6 rounded-xl border border-brand-200 bg-brand-50 p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold text-brand-950">Cari ruangan pengganti</h2>
        <span className="rounded-md bg-brand-800 px-1.5 py-0.5 text-xs font-bold text-white">
          AI
        </span>
      </div>
      <p className="mt-1 text-sm text-brand-900">
        <strong>{room.name}</strong> sedang tidak tersedia. Pilih hal yang paling penting untukmu,
        lalu kami carikan ruangan serupa.
      </p>

      <div role="group" aria-label="Fokus rekomendasi" className="mt-4 flex flex-wrap gap-2">
        {focusOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={focus === option.value}
            disabled={status === 'loading'}
            onClick={() => handleRecommend(option.value)}
            className={[
              'rounded-full border px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-wait',
              focus === option.value
                ? 'border-brand-800 bg-brand-800 text-white'
                : 'border-brand-300 bg-white text-brand-900 hover:bg-brand-100',
            ].join(' ')}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4">
        {status === 'loading' && (
          <p className="text-sm text-brand-900">Mencari ruangan pengganti...</p>
        )}

        {status === 'error' && (
          <p className="text-sm text-rose-700">
            Rekomendasi belum bisa dimuat. Pastikan backend berjalan, lalu coba pilih fokus lagi.
          </p>
        )}

        {status === 'done' && alternatives.length === 0 && (
          <p className="text-sm text-brand-900">Belum ada ruangan pengganti yang cocok.</p>
        )}

        {status === 'done' && alternatives.length > 0 && (
          <ul className="space-y-2">
            {alternatives.map((alt) => (
              <li key={alt.id} className="rounded-lg border border-brand-100 bg-white p-3 text-sm">
                <p className="font-bold">{alt.name}</p>
                <p className="text-slate-600">
                  {[
                    alt.faculty,
                    alt.building,
                    alt.capacity && `${alt.capacity} orang`,
                    alt.floor && `Lt. ${alt.floor}`,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                {alt.reason && <p className="mt-1 text-slate-700">{alt.reason}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
