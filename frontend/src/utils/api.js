import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export const api = axios.create({
  baseURL: API_URL,
})

// Backend menyimpan fasilitas sebagai string dipisah koma (mis. "AC, Wi-Fi").
export function parseFacilities(facilities) {
  if (Array.isArray(facilities)) return facilities
  if (typeof facilities !== 'string') return []
  return facilities
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}
