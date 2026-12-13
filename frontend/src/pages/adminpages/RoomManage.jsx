import { useMemo, useState } from 'react'
import { PlusIcon, SearchIcon } from '../../components/Icons.jsx'
import ConfirmDeleteModal from '../../components/admin/ConfirmDeleteModal.jsx'
import FeedbackBanner from '../../components/admin/FeedbackBanner.jsx'
import RoomFormModal from '../../components/admin/RoomFormModal.jsx'
import RoomTable from '../../components/admin/RoomTable.jsx'
import { useDeleteConfirm } from '../../hooks/useDeleteConfirm.js'
import { useRoomCatalog } from '../../hooks/useRoomCatalog.js'
import { useRoomForm } from '../../hooks/useRoomForm.js'
import { api, apiPath } from '../../utils/api.js'
import { getAuthHeaders } from '../../utils/authStorage.js'
import { USER_ROLES } from '../../utils/constants.js'
import { useAuth } from '../../utils/useAuth.js'
import { usePageSeo } from '../../utils/usePageSeo.js'

export default function RoomManage() {
  const { token, role, faculty } = useAuth()
  const isRektorat = role === USER_ROLES.REKTORAT
  const myFacultyId = faculty?.faculty_id ?? faculty?.id ?? ''

  usePageSeo({
    title: isRektorat ? 'Kelola Semua Ruangan' : `Kelola Ruangan ${faculty?.code || 'Fakultas'}`,
    description: 'Tambah, ubah, dan kelola data serta foto ruangan fakultas.',
    noIndex: true,
  })

  const { rooms, faculties, categories, loading, error: catalogError, refetch } = useRoomCatalog()
  const [feedback, setFeedback] = useState(null)
  const [search, setSearch] = useState('')
  const [filterFaculty, setFilterFaculty] = useState('all')
  const [filterCategory, setFilterCategory] = useState('all')

  const {
    modalOpen,
    setModalOpen,
    editingRoom,
    form,
    setForm,
    previewUrl,
    formError,
    saving,
    openCreateModal,
    openEditModal,
    handleFileChange,
    handleSubmit,
  } = useRoomForm({
    token,
    isRektorat,
    myFacultyId,
    faculties,
    categories,
    onSuccess: async (message) => {
      setFeedback({ type: 'success', text: message })
      await refetch()
    },
  })

  const { deleteTarget, setDeleteTarget, deleting, confirmDelete } = useDeleteConfirm()

  const activeFeedback = feedback ?? (catalogError ? { type: 'error', text: catalogError } : null)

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

  const handleDelete = () =>
    confirmDelete(async (target) => {
      const roomId = target.room_id ?? target.id
      try {
        await api.delete(apiPath(`/rooms/${roomId}`), {
          headers: getAuthHeaders(token),
        })
        setFeedback({ type: 'success', text: `Ruangan "${target.name}" berhasil dihapus.` })
        await refetch()
      } catch (err) {
        setFeedback({
          type: 'error',
          text: err.response?.data?.message || 'Gagal menghapus ruangan.',
        })
      }
    })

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

      <FeedbackBanner feedback={activeFeedback} onClose={() => setFeedback(null)} />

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
