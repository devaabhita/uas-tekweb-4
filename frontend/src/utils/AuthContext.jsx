import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, apiPath } from './api.js'
import { AuthContext } from './useAuth.js'
import {
  clearAuthSession,
  isAdminRole,
  readAuthSession,
  saveAuthSession,
} from './authStorage.js'

export function AuthProvider({ children }) {
  const initialSession = readAuthSession()
  const [token, setToken] = useState(initialSession.token)
  const [role, setRole] = useState(initialSession.role)
  const [faculty, setFaculty] = useState(initialSession.faculty)
  const [user, setUser] = useState(initialSession.user)
  const [isLoading, setIsLoading] = useState(false)

  const setSession = useCallback((next) => {
    const nextToken = next?.token ?? null
    const nextRole = next?.role ?? next?.user?.role ?? ''
    const nextFaculty = next?.faculty ?? next?.user?.faculty ?? null
    const nextUser = next?.user ?? null

    saveAuthSession({
      token: nextToken ?? undefined,
      role: nextRole,
      faculty: nextFaculty,
      user: nextUser,
    })

    setToken(nextToken)
    setRole(nextRole)
    setFaculty(nextFaculty)
    setUser(nextUser)
  }, [])

  const clearSession = useCallback(() => {
    clearAuthSession()
    setToken(null)
    setRole('')
    setFaculty(null)
    setUser(null)
  }, [])

  const applyProfile = useCallback((profile) => {
    if (!profile) return
    const nextRole = profile.role ?? ''
    const nextFaculty = profile.faculty ?? null
    setUser(profile)
    if (nextRole) setRole(nextRole)
    setFaculty(nextFaculty)

    saveAuthSession({
      user: profile,
      ...(nextRole ? { role: nextRole } : {}),
      faculty: nextFaculty,
    })
  }, [])

  const refreshUser = useCallback(async () => {
    const currentToken = localStorage.getItem('token')
    if (!currentToken) return null

    setIsLoading(true)
    try {
      const { data: profile } = await api.get(apiPath('/user'))
      applyProfile(profile)
      return profile ?? null
    } catch (err) {
      if (err?.response?.status === 401) {
        clearSession()
      }
      return null
    } finally {
      setIsLoading(false)
    }
  }, [applyProfile, clearSession])

  useEffect(() => {
    if (!token) return
    let active = true

    api
      .get(apiPath('/user'))
      .then((res) => {
        if (!active || !res.data) return
        applyProfile(res.data)
      })
      .catch((err) => {
        if (!active) return
        if (err?.response?.status === 401) {
          clearSession()
        }
      })

    return () => {
      active = false
    }
  }, [token, applyProfile, clearSession])

  const logout = useCallback(async () => {
    try {
      if (token) {
        await api.post(apiPath('/logout'), {})
      }
    } catch {
      // Tetap bersihkan sesi lokal jika server tidak merespons atau token sudah kedaluwarsa.
    } finally {
      clearSession()
    }
  }, [token, clearSession])

  const value = useMemo(
    () => ({
      token,
      role,
      faculty,
      user,
      isLoading,
      isAuthenticated: Boolean(token),
      isAdmin: isAdminRole(role),
      setSession,
      clearSession,
      refreshUser,
      logout,
    }),
    [token, role, faculty, user, isLoading, setSession, clearSession, refreshUser, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
