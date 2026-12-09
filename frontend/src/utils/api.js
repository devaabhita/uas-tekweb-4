import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
export const apiOrigin = API_URL.replace(/\/api\/?$/, '').replace(/\/+$/, '')

export const api = axios.create({
  baseURL: API_URL,
})

// Interceptor otomatis menyisipkan token Bearer dari localStorage untuk request terautentikasi.
api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('token')
    if (token && !config.headers?.Authorization) {
      config.headers = config.headers ?? {}
      config.headers.Authorization = `Bearer ${token}`
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia.
  }

  return config
})

export function apiPath(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return API_URL.replace(/\/+$/, '').endsWith('/api') ? normalized : `/api${normalized}`
}

export function apiUrl(path) {
  const base = API_URL.replace(/\/+$/, '')
  return `${base}${apiPath(path)}`
}

export function unwrapData(response) {
  return Array.isArray(response?.data) ? response.data : (response?.data?.data ?? [])
}

export function resolveRoomImg(room) {
  const raw = room?.img_url || room?.img
  if (!raw) return null
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) {
    return raw
  }
  if (raw.startsWith('/')) return `${apiOrigin}${raw}`
  return `${apiOrigin}/storage/${raw.replace(/^storage\//, '')}`
}

// Backend menyimpan fasilitas sebagai string dipisah koma (mis. "AC, Wi-Fi").
export function parseFacilities(facilities) {
  if (Array.isArray(facilities)) return facilities
  if (typeof facilities !== 'string') return []
  return facilities
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}
