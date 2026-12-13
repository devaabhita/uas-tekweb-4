import { USER_ROLES } from './constants.js'

export const isAdminRole = (role) =>
  role === USER_ROLES.REKTORAT || role === USER_ROLES.ADMIN_FAKULTAS

export function readStoredJson(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function readAuthSession() {
  try {
    return {
      token: localStorage.getItem('token'),
      role: localStorage.getItem('role') || '',
      faculty: readStoredJson('faculty', null),
      user: readStoredJson('user', null),
    }
  } catch {
    return { token: null, role: '', faculty: null, user: null }
  }
}

export function saveAuthSession({ token, role, faculty, user }) {
  try {
    if (token !== undefined) localStorage.setItem('token', token)
    if (role !== undefined) localStorage.setItem('role', role)
    if (faculty !== undefined) localStorage.setItem('faculty', JSON.stringify(faculty))
    if (user !== undefined) localStorage.setItem('user', JSON.stringify(user))
  } catch {
    // Abaikan jika penyimpanan lokal diblokir.
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem('token')
    localStorage.removeItem('role')
    localStorage.removeItem('faculty')
    localStorage.removeItem('user')
  } catch {
    // Abaikan jika penyimpanan lokal diblokir.
  }
}

export function getAuthHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {}
}
