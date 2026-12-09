import { useCallback, useEffect, useState } from 'react'
import { api, apiPath } from './api.js'

/**
 * Custom hook reusable untuk pengambilan data API dengan state loading, error, dan refetch.
 */
export function useFetch(endpoint, { enabled = true, initialData = null } = {}) {
  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(Boolean(enabled))
  const [error, setError] = useState(null)

  const refetch = useCallback(async () => {
    if (!enabled || !endpoint) return null

    setLoading(true)
    setError(null)
    try {
      const response = await api.get(apiPath(endpoint))
      setData(response.data)
      return response.data
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Gagal memuat data.')
      return null
    } finally {
      setLoading(false)
    }
  }, [endpoint, enabled])

  useEffect(() => {
    if (!enabled || !endpoint) return
    let active = true

    api
      .get(apiPath(endpoint))
      .then((response) => {
        if (!active) return
        setData(response.data)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err?.response?.data?.message || err?.message || 'Gagal memuat data.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [endpoint, enabled])

  return { data, loading, error, refetch }
}
