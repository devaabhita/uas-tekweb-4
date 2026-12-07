import { useCallback, useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { PlusIcon, SearchIcon } from '../../components/Icons.jsx'
import ConfirmDeleteModal from '../../components/admin/ConfirmDeleteModal.jsx'
import FeedbackBanner from '../../components/admin/FeedbackBanner.jsx'
import RoomFormModal from '../../components/admin/RoomFormModal.jsx'
import RoomTable from '../../components/admin/RoomTable.jsx'
import { api, apiPath, resolveRoomImg, unwrapData } from '../../utils/api.js'
import { getAuthHeaders, readAuthSession } from '../../utils/authStorage.js'
import { usePageSeo } from '../../utils/usePageSeo.js'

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

const loadRoomCatalogData = async () => {
  const [roomsRes, facultiesRes, categoriesRes] = await Promise.all([
    api.get(apiPath('/rooms'), { params: { per_page: 1000 } }),
    api.get(apiPath('/faculties')),
    api.get(apiPath('/categories')),
  ])
  return {
    rooms: unwrapData(roomsRes),
    faculties: unwrapData(facultiesRes),
    categories: unwrapData(categoriesRes),
  }
}

export default function RoomManage() {
  const outlet = useOutletContext() || {}
  const session = readAuthSession()
  const token = outlet.token || session.token || ''
  const role = outlet.role || session.role || ''
  const faculty = outlet.faculty ?? session.faculty

  const isRektorat = role === 'rektorat'
  const myFacultyId = faculty?.faculty_id ?? faculty?.id ?? ''

  usePageSeo({
    title: isRektorat ? 'Kelola Semua Ruangan' : `Kelola Ruangan ${faculty?.code || 'Fakultas'}`,
    description: 'Tambah, ubah, dan kelola data serta foto ruangan fakultas.',
    noIndex: true,
  })

  const [rooms, setRooms] = useState([])
  const [faculties, setFaculties] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)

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
      const data = await loadRoomCatalogData()
      setRooms(data.rooms)
      setFaculties(data.faculties)
      setCategories(data.categories)
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memuat data ruangan dari server.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    loadRoomCatalogData()
      .then((data) => {
        if (!active) return
        setRooms(data.rooms)
        setFaculties(data.faculties)
        setCategories(data.categories)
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
      const headers = getAuthHeaders(token)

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
        headers: getAuthHeaders(token),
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

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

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

      <RoomTable
        loading={loading}
        rooms={visibleRooms}
        onEdit={openEditModal}
        onDelete={setDeleteTarget}
      />

      <RoomFormModal
        open={modalOpen}
        editingRoom={editingRoom}
        isRektorat={isRektorat}
        faculty={faculty}
        faculties={faculties}
        categories={categories}
        form={form}
        setForm={setForm}
        previewUrl={previewUrl}
        formError={formError}
        saving={saving}
        onFileChange={handleFileChange}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />

      <ConfirmDeleteModal
        target={deleteTarget}
        title="Hapus Ruangan?"
        description={
          deleteTarget && (
            <>
              Ruangan <strong className="text-slate-900">{deleteTarget.name}</strong> akan dihapus permanen
              dari sistem beserta fotonya.
            </>
          )
        }
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  )
}
