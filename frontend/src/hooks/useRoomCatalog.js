import { useCallback, useEffect, useState } from 'react'
import { api, apiPath, unwrapData } from '../utils/api.js'

export function useRoomCatalog({ enabled = true } = {}) {
  const [rooms, setRooms] = useState([])
  const [faculties, setFaculties] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(Boolean(enabled))
  const [error, setError] = useState('')

  const refetch = useCallback(async () => {
    if (!enabled) {
      setLoading(false)
      return null
    }

    setLoading(true)
    setError('')

    try {
      const [roomsRes, facultiesRes, categoriesRes] = await Promise.all([
        api.get(apiPath('/rooms'), { params: { per_page: 1000 } }),
        api.get(apiPath('/faculties')),
        api.get(apiPath('/categories')),
      ])

      const nextData = {
        rooms: unwrapData(roomsRes),
        faculties: unwrapData(facultiesRes),
        categories: unwrapData(categoriesRes),
      }

      setRooms(nextData.rooms)
      setFaculties(nextData.faculties)
      setCategories(nextData.categories)

      return nextData
    } catch {
      setError('Gagal memuat data ruangan dari server.')
      return null
    } finally {
      setLoading(false)
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) {
      return undefined
    }

    let active = true

    Promise.all([
      api.get(apiPath('/rooms'), { params: { per_page: 1000 } }),
      api.get(apiPath('/faculties')),
      api.get(apiPath('/categories')),
    ])
      .then(([roomsRes, facultiesRes, categoriesRes]) => {
        if (!active) return
        setRooms(unwrapData(roomsRes))
        setFaculties(unwrapData(facultiesRes))
        setCategories(unwrapData(categoriesRes))
        setError('')
      })
      .catch(() => {
        if (!active) return
        setError('Gagal memuat data ruangan dari server.')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [enabled])

  return {
    rooms,
    faculties,
    categories,
    loading: enabled ? loading : false,
    error,
    refetch,
  }
}
