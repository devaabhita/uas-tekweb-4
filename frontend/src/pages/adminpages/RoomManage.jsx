import { useCallback, useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { PlusIcon, SearchIcon, TrashIcon, XIcon } from '../../components/Icons.jsx'
import { API_URL, api, parseFacilities } from '../../utils/api.js'
import { usePageSeo } from '../../utils/usePageSeo.js'
import { defaultFacultyTheme, facultyTheme, layoutTypes } from '../../utils/constants.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)
const apiOrigin = API_URL.replace(/\/api\/?$/, '').replace(/\/+$/, '')
const unwrap = (res) => (Array.isArray(res.data) ? res.data : (res.data?.data ?? []))

function resolveRoomImg(room) {
  const raw = room?.img_url || room?.img
  if (!raw) return null
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) return raw
  if (raw.startsWith('/')) return `${apiOrigin}${raw}`
  return `${apiOrigin}/storage/${raw.replace(/^storage\//, '')}`
}

const emptyForm = (defaultFacultyId = '') => ({
  name: '',
  faculty_id: defaultFacultyId ? String(defaultFacultyId) : '',
  category_id: '',
  capacity: '30',
  floor: '1',
  layout_type: 'klasikal',
  status: 'available',
  facilities: '',
  description: '',
  imgFile: null,
})

export default function RoomManage() {
  const outlet = useOutletContext() || {}
  const token = outlet.token || localStorage.getItem('token') || ''
  const role = outlet.role || localStorage.getItem('role') || ''
  const faculty = outlet.faculty ?? (() => {
    try {
      return JSON.parse(localStorage.getItem('faculty') || 'null')
    } catch {
      return null
    }
  })()

  const isRektorat = role === 'rektorat'
  const myFacultyId = faculty?.faculty_id ?? faculty?.id ?? ''

  usePageSeo({
    title: isRektorat ? 'Kelola Semua Ruangan' : `Kelola Ruangan ${faculty?.code || 'Fakultas'}`,
    description: 'Tambah, ubah, dan kelola data serta foto ruangan fakultas.',
  })

  const [rooms, setRooms] = useState([])
  const [faculties, setFaculties] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null) // { type: 'success'|'error', text: string }

  const [search, setSearch] = useState('')
  const [filterFaculty, setFilterFaculty] = useState('all')
  const [filterCategory, setFilterCategory] = useState('all')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingRoom, setEditingRoom] = useState(null)
  const [form, setForm] = useState(() => emptyForm(isRektorat ? '' : myFacultyId))
  const [previewUrl, setPreviewUrl] = useState(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const fetchAll = useCallback(async () => {
    try {
      const [roomsRes, facultiesRes, categoriesRes] = await Promise.all([
        api.get(apiPath('/rooms'), { params: { per_page: 1000 } }),
        api.get(apiPath('/faculties')),
        api.get(apiPath('/categories')),
      ])
      setRooms(unwrap(roomsRes))
      setFaculties(unwrap(facultiesRes))
      setCategories(unwrap(categoriesRes))
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memuat data ruangan dari server.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    Promise.all([
      api.get(apiPath('/rooms'), { params: { per_page: 1000 } }),
      api.get(apiPath('/faculties')),
      api.get(apiPath('/categories')),
    ])
      .then(([roomsRes, facultiesRes, categoriesRes]) => {
        if (!active) return
        setRooms(unwrap(roomsRes))
        setFaculties(unwrap(facultiesRes))
        setCategories(unwrap(categoriesRes))
      })
      .catch(() => {
        if (!active) return
        setFeedback({ type: 'error', text: 'Gagal memuat data ruangan dari server.' })
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Bersihkan object URL preview gambar saat berubah / unmount.
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const visibleRooms = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rooms.filter((room) => {
      const roomFacultyId = Number(room.faculty_id ?? room.faculty?.faculty_id ?? room.faculty?.id)
      if (!isRektorat && myFacultyId && roomFacultyId !== Number(myFacultyId)) return false
      if (isRektorat && filterFaculty !== 'all' && roomFacultyId !== Number(filterFaculty)) return false
      const roomCategoryId = Number(room.category_id ?? room.category?.category_id ?? room.category?.id)
      if (filterCategory !== 'all' && roomCategoryId !== Number(filterCategory)) return false
      if (!q) return true
      return [room.name, room.faculty?.name, room.faculty?.code, room.faculty?.building]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [rooms, search, filterFaculty, filterCategory, isRektorat, myFacultyId])

  const openCreateModal = () => {
    setEditingRoom(null)
    const defaultCat = categories[0]?.category_id ?? categories[0]?.id ?? ''
    setForm({
      ...emptyForm(isRektorat ? (faculties[0]?.faculty_id ?? faculties[0]?.id ?? '') : myFacultyId),
      category_id: defaultCat ? String(defaultCat) : '',
    })
    setPreviewUrl(null)
    setFormError('')
    setModalOpen(true)
  }

  const openEditModal = (room) => {
    setEditingRoom(room)
    const facId = room.faculty_id ?? room.faculty?.faculty_id ?? room.faculty?.id ?? myFacultyId
    const catId = room.category_id ?? room.category?.category_id ?? room.category?.id ?? ''
    const facList = Array.isArray(room.facilities)
      ? room.facilities.join(', ')
      : (room.facilities ?? '')

    setForm({
      name: room.name ?? '',
      faculty_id: isRektorat ? String(facId) : String(myFacultyId || facId),
      category_id: String(catId),
      capacity: String(room.capacity ?? 30),
      floor: String(room.floor ?? 1),
      layout_type: room.layout_type || 'klasikal',
      status: room.status === 'unavailable' || room.status === 'tidak_tersedia' ? 'unavailable' : 'available',
      facilities: facList,
      description: room.description ?? '',
      imgFile: null,
    })
    setPreviewUrl(resolveRoomImg(room))
    setFormError('')
    setModalOpen(true)
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null
    setForm((prev) => ({ ...prev, imgFile: file }))
    if (file) {
      setPreviewUrl(URL.createObjectURL(file))
    } else {
      setPreviewUrl(editingRoom ? resolveRoomImg(editingRoom) : null)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')

    if (!form.name.trim()) {
      setFormError('Nama ruangan wajib diisi.')
      return
    }
    if (isRektorat && !form.faculty_id) {
      setFormError('Fakultas wajib dipilih.')
      return
    }
    if (!form.category_id) {
      setFormError('Kategori ruangan wajib dipilih.')
      return
    }
    if (!Number(form.capacity) || Number(form.capacity) < 1) {
      setFormError('Kapasitas minimal 1 orang.')
      return
    }
    if (!Number(form.floor) || Number(form.floor) < 1) {
      setFormError('Lantai minimal 1.')
      return
    }

    const resolvedFacultyId = isRektorat ? form.faculty_id : String(myFacultyId || form.faculty_id || '')
    const payload = new FormData()
    payload.append('name', form.name.trim())
    if (resolvedFacultyId) {
      payload.append('faculty_id', resolvedFacultyId)
    }
    payload.append('category_id', form.category_id)
    payload.append('capacity', String(Number(form.capacity)))
    payload.append('floor', String(Number(form.floor)))
    payload.append('layout_type', form.layout_type)
    payload.append('status', form.status)
    payload.append('facilities', form.facilities.trim())
    payload.append('description', form.description.trim())
    if (form.imgFile) {
      payload.append('img', form.imgFile)
    }

    setSaving(true)
    try {
      const headers = {
        Authorization: `Bearer ${token}`,
      }

      if (editingRoom) {
        const roomId = editingRoom.room_id ?? editingRoom.id
        payload.append('_method', 'PUT')
        await api.post(apiPath(`/rooms/${roomId}`), payload, { headers })
        setFeedback({ type: 'success', text: `Ruangan "${form.name.trim()}" berhasil diperbarui.` })
      } else {
        await api.post(apiPath('/rooms'), payload, { headers })
        setFeedback({ type: 'success', text: `Ruangan "${form.name.trim()}" berhasil ditambahkan.` })
      }

      setModalOpen(false)
      await fetchAll()
    } catch (err) {
      const firstValidation = err.response?.data?.errors
        ? Object.values(err.response.data.errors).flat()[0]
        : null
      setFormError(
        firstValidation ||
          err.response?.data?.message ||
          'Gagal menyimpan data ruangan. Pastikan endpoint CRUD ruangan di backend tersedia.',
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const roomId = deleteTarget.room_id ?? deleteTarget.id
    setDeleting(true)
    try {
      await api.delete(apiPath(`/rooms/${roomId}`), {
        headers: { Authorization: `Bearer ${token}` },
      })
      setFeedback({ type: 'success', text: `Ruangan "${deleteTarget.name}" berhasil dihapus.` })
      setDeleteTarget(null)
      await fetchAll()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Gagal menghapus ruangan.',
      })
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {isRektorat ? 'Kelola Seluruh Ruangan' : `Kelola Ruangan ${faculty?.code ?? 'Fakultas'}`}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isRektorat
              ? 'Tambah, ubah, atau hapus ruangan dari semua gedung fakultas.'
              : `Hanya menampilkan dan mengelola ruangan milik ${faculty?.building ?? 'fakultas Anda'}.`}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-900"
        >
          <PlusIcon className="size-4" />
          <span>Tambah Ruangan</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={[
            'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium',
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800',
          ].join(' ')}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Tutup notifikasi"
            className="rounded-md p-1 hover:bg-black/5"
          >
            <XIcon className="size-4" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={isRektorat ? 'lg:col-span-2' : 'sm:col-span-1 lg:col-span-3'}>
          <label htmlFor="room-search" className="sr-only">
            Cari ruangan
          </label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              id="room-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama ruangan atau gedung..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
            />
          </div>
        </div>

        {isRektorat && (
          <div>
            <label htmlFor="filter-faculty" className="sr-only">
              Filter Fakultas
            </label>
            <select
              id="filter-faculty"
              value={filterFaculty}
              onChange={(e) => setFilterFaculty(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
            >
              <option value="all">Semua Fakultas</option>
              {faculties.map((f) => (
                <option key={f.faculty_id ?? f.id} value={f.faculty_id ?? f.id}>
                  {f.code} - {f.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="filter-category" className="sr-only">
            Filter Kategori
          </label>
          <select
            id="filter-category"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.category_id ?? c.id} value={c.category_id ?? c.id}>
                {c.category ?? c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabel Ruangan */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Memuat daftar ruangan...</div>
        ) : visibleRooms.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-bold text-slate-800">Tidak ada ruangan ditemukan</p>
            <p className="mt-1 text-sm text-slate-500">
              Coba ubah filter pencarian atau tambahkan ruangan baru.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">Ruangan</th>
                  <th className="px-4 py-3.5">Fakultas & Gedung</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Spesifikasi</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRooms.map((room) => {
                  const id = room.room_id ?? room.id
                  const imgSrc = resolveRoomImg(room)
                  const available = room.status === 'available' || room.status === 'tersedia'
                  const theme = facultyTheme[room.faculty?.code] ?? defaultFacultyTheme
                  const facilities = parseFacilities(room.facilities)

                  return (
                    <tr key={id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={room.name}
                              className="size-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                            />
                          ) : (
                            <div
                              className="flex size-12 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                              style={{ backgroundColor: theme.bg, color: theme.fg }}
                            >
                              {room.faculty?.code ?? 'RK'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900">{room.name}</p>
                            {facilities.length > 0 && (
                              <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                                {facilities.join(', ')}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800">{room.faculty?.code ?? '-'}</p>
                        <p className="text-xs text-slate-500">{room.faculty?.building ?? '-'}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {room.category?.category ?? room.category?.name ?? '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <p className="font-semibold text-slate-800">{room.capacity} orang</p>
                        <p>
                          Lt. {room.floor ?? '-'} ·{' '}
                          {layoutTypes.find((l) => l.value === room.layout_type)?.label ?? room.layout_type ?? '-'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={[
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
                            available ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
                          ].join(' ')}
                        >
                          <span className={`size-1.5 rounded-full ${available ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                          {available ? 'Tersedia' : 'Tidak tersedia'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(room)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(room)}
                            aria-label={`Hapus ${room.name}`}
                            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            <TrashIcon className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Ruangan */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="room-modal-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h2 id="room-modal-title" className="font-display text-xl font-bold text-slate-900">
                {editingRoom ? 'Edit Data Ruangan' : 'Tambah Ruangan Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <XIcon className="size-5" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="rm-name" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Nama Ruangan <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="rm-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Contoh: Laboratorium Komputer 1"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="rm-faculty" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Fakultas / Gedung <span className="text-rose-600">*</span>
                  </label>
                  {isRektorat ? (
                    <select
                      id="rm-faculty"
                      value={form.faculty_id}
                      onChange={(e) => setForm((p) => ({ ...p, faculty_id: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      required
                    >
                      <option value="">Pilih fakultas</option>
                      {faculties.map((f) => (
                        <option key={f.faculty_id ?? f.id} value={f.faculty_id ?? f.id}>
                          {f.code} - {f.building}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm font-semibold text-slate-700">
                      {faculty?.code} — {faculty?.building} (Otomatis sesuai akun)
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="rm-category" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Kategori <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="rm-category"
                    value={form.category_id}
                    onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    required
                  >
                    <option value="">Pilih kategori</option>
                    {categories.map((c) => (
                      <option key={c.category_id ?? c.id} value={c.category_id ?? c.id}>
                        {c.category ?? c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="rm-capacity" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Kapasitas (Orang) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="rm-capacity"
                    type="number"
                    min="1"
                    value={form.capacity}
                    onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="rm-floor" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Lantai <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="rm-floor"
                    type="number"
                    min="1"
                    value={form.floor}
                    onChange={(e) => setForm((p) => ({ ...p, floor: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="rm-layout" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Tipe Tata Letak
                  </label>
                  <select
                    id="rm-layout"
                    value={form.layout_type}
                    onChange={(e) => setForm((p) => ({ ...p, layout_type: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {layoutTypes.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="rm-status" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Status Ketersediaan
                  </label>
                  <select
                    id="rm-status"
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="available">Tersedia</option>
                    <option value="unavailable">Tidak tersedia</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="rm-facilities" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Fasilitas (pisahkan dengan koma)
                  </label>
                  <input
                    id="rm-facilities"
                    type="text"
                    value={form.facilities}
                    onChange={(e) => setForm((p) => ({ ...p, facilities: e.target.value }))}
                    placeholder="Contoh: Proyektor, AC, Wi-Fi, Sound system"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="rm-description" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Deskripsi Ruangan
                  </label>
                  <textarea
                    id="rm-description"
                    rows="3"
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Keterangan singkat lokasi, kegunaan, atau ketentuan pemakaian..."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="rm-img" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Foto Ruangan (opsional)
                  </label>
                  <input
                    id="rm-img"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-brand-900 hover:file:bg-brand-100"
                  />
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Pratinjau foto ruangan"
                      className="mt-3 h-40 w-full rounded-xl border border-slate-200 object-cover"
                    />
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-brand-800 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-900 disabled:bg-brand-400"
                >
                  {saving ? 'Menyimpan...' : editingRoom ? 'Simpan Perubahan' : 'Simpan Ruangan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-slate-900">Hapus Ruangan?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Ruangan <strong className="text-slate-900">{deleteTarget.name}</strong> akan dihapus permanen
              dari sistem beserta fotonya.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:bg-rose-400"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
