import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import DashboardHero from '../../components/DashboardHero.jsx'
import RoomCatalogSection from '../../components/RoomCatalogSection.jsx'
import RoomFilters from '../../components/RoomFilters.jsx'
import { api, apiPath, unwrapData } from '../../utils/api.js'
import { layoutTypes } from '../../utils/constants.js'
import { isRoomAvailable } from '../../utils/roomHelpers.js'
import { usePageSeo } from '../../utils/usePageSeo.js'

const PAGE_SIZE = 9 // 3 kolom x 3 baris

export default function Dashboard() {
  const [rooms, setRooms] = useState([])
  const [faculties, setFaculties] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const [query, setQuery] = useState('')
  const [facultyId, setFacultyId] = useState('all')
  const [categoryId, setCategoryId] = useState('all')

  const dashboardJsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Katalog Ruangan Kampus Undiksha',
      description:
        'Telusuri laboratorium, ruang kelas, ruang rapat, dan aula beserta waktu ketersediaan lintas 8 fakultas Universitas Pendidikan Ganesha.',
      url: typeof window !== 'undefined' ? `${window.location.origin}/` : '',
      numberOfItems: rooms.length,
    }),
    [rooms.length],
  )

  usePageSeo({
    title: 'Katalog Ruangan & Jadwal Ketersediaan',
    description:
      'Cari dan pinjam ruangan kampus Undiksha lintas 8 fakultas lengkap dengan spesifikasi, fasilitas, dan waktu ketersediaan real-time.',
    keywords:
      'katalog ruangan Undiksha, jadwal ketersediaan ruangan, peminjaman aula, laboratorium, ruang rapat kampus',
    canonicalPath: '/',
    jsonLd: dashboardJsonLd,
  })

  useEffect(() => {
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
      })
      .catch(() => {
        if (!active) return
        setLoadError(true)
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const floors = useMemo(
    () =>
      [...new Set(rooms.map((room) => room.floor).filter((f) => f !== null && f !== undefined))].sort(
        (a, b) => a - b,
      ),
    [rooms],
  )

  // Lantai dan tata letak disimpan di URL: ?floor=1&layout_type=teater
  const [searchParams, setSearchParams] = useSearchParams()
  const floorParam = searchParams.get('floor')
  const layoutParam = searchParams.get('layout_type')
  const floor = floors.includes(Number(floorParam)) ? floorParam : 'all'
  const layoutType = layoutTypes.some((l) => l.value === layoutParam) ? layoutParam : 'all'

  const setParam = (key, value) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === 'all') next.delete(key)
        else next.set(key, value)
        if (key !== 'page') next.delete('page')
        return next
      },
      { replace: true },
    )
  }

  const applyFilter = (setter, value) => {
    setter(value)
    setParam('page', 'all')
  }

  const baseResults = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rooms.filter((room) => {
      if (facultyId !== 'all' && room.faculty_id !== Number(facultyId)) return false
      if (floor !== 'all' && room.floor !== Number(floor)) return false
      if (layoutType !== 'all' && room.layout_type !== layoutType) return false
      if (!q) return true
      return [room.name, room.faculty?.name, room.faculty?.code, room.faculty?.building]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [rooms, query, facultyId, floor, layoutType])

  const results = useMemo(
    () =>
      categoryId === 'all'
        ? baseResults
        : baseResults.filter((room) => room.category_id === Number(categoryId)),
    [baseResults, categoryId],
  )

  const listRef = useRef(null)
  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE))
  const pageParam = Number(searchParams.get('page'))
  const page = Number.isInteger(pageParam) && pageParam >= 1 ? Math.min(pageParam, totalPages) : 1
  const pagedResults = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const firstItem = results.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const lastItem = Math.min(page * PAGE_SIZE, results.length)

  const goToPage = (nextPage) => {
    setParam('page', nextPage === 1 ? 'all' : String(nextPage))
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    listRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  }

  const countByCategory = useMemo(() => {
    const counts = {}
    baseResults.forEach((room) => {
      counts[room.category_id] = (counts[room.category_id] ?? 0) + 1
    })
    return counts
  }, [baseResults])

  const hasFilter =
    query !== '' ||
    facultyId !== 'all' ||
    categoryId !== 'all' ||
    floor !== 'all' ||
    layoutType !== 'all'

  const resetFilters = () => {
    setQuery('')
    setFacultyId('all')
    setCategoryId('all')
    setSearchParams({}, { replace: true })
  }

  // Semua ruangan yang cocok sedang tidak tersedia: tawarkan bantuan Chatbot AI.
  const unavailableMatch =
    hasFilter && results.length > 0 && results.every((room) => !isRoomAvailable(room))
      ? results[0]
      : null

  return (
    <>
      <DashboardHero query={query} onQueryChange={(val) => applyFilter(setQuery, val)} />

      <RoomFilters
        faculties={faculties}
        floors={floors}
        categories={categories}
        facultyId={facultyId}
        floor={floor}
        layoutType={layoutType}
        categoryId={categoryId}
        baseCount={baseResults.length}
        countByCategory={countByCategory}
        firstItem={firstItem}
        lastItem={lastItem}
        totalResults={results.length}
        hasFilter={hasFilter}
        onFacultyChange={(val) => applyFilter(setFacultyId, val)}
        onFloorChange={(val) => setParam('floor', val)}
        onLayoutChange={(val) => setParam('layout_type', val)}
        onCategoryChange={(val) => applyFilter(setCategoryId, val)}
        onReset={resetFilters}
      />

      <RoomCatalogSection
        listRef={listRef}
        loading={loading}
        loadError={loadError}
        unavailableMatch={unavailableMatch}
        resultsCount={results.length}
        pagedResults={pagedResults}
        page={page}
        totalPages={totalPages}
        onPageChange={goToPage}
        onReset={resetFilters}
      />
    </>
  )
}
