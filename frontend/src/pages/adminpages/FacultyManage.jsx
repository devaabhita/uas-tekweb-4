import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { PlusIcon, SearchIcon, TrashIcon, XIcon } from '../../components/Icons.jsx'
import { API_URL, api } from '../../utils/api.js'
import { usePageSeo } from '../../utils/usePageSeo.js'
import { defaultFacultyTheme, facultyLogos, facultyTheme } from '../../utils/constants.js'

const apiPath = (path) => (API_URL.replace(/\/+$/, '').endsWith('/api') ? path : `/api${path}`)
const unwrap = (res) => (Array.isArray(res.data) ? res.data : (res.data?.data ?? []))

const emptyForm = { name: '', code: '', building: '' }

export default function FacultyManage() {
  const outlet = useOutletContext() || {}
  const token = outlet.token || localStorage.getItem('token') || ''
  const role = outlet.role || localStorage.getItem('role') || ''
  const isRektorat = role === 'rektorat'

  usePageSeo({
    title: 'Kelola Fakultas',
    description: 'Kelola daftar fakultas dan gedung di lingkungan Undiksha.',
  })

  const [faculties, setFaculties] = useState([])
  const [rooms, setRooms] = useState([])
  const [loading, setLoading] = useState(isRektorat)
  const [search, setSearch] = useState('')
  const [feedback, setFeedback] = useState(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingFaculty, setEditingFaculty] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const fetchData = useCallback(async () => {
    try {
      const [facRes, roomRes] = await Promise.all([
        api.get(apiPath('/faculties')),
        api.get(apiPath('/rooms'), { params: { per_page: 1000 } }),
      ])
      setFaculties(unwrap(facRes))
      setRooms(unwrap(roomRes))
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memuat data fakultas dari server.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isRektorat) return
    let active = true

    Promise.all([
      api.get(apiPath('/faculties')),
      api.get(apiPath('/rooms'), { params: { per_page: 1000 } }),
    ])
      .then(([facRes, roomRes]) => {
        if (!active) return
        setFaculties(unwrap(facRes))
        setRooms(unwrap(roomRes))
      })
      .catch(() => {
        if (!active) return
        setFeedback({ type: 'error', text: 'Gagal memuat data fakultas dari server.' })
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [isRektorat])

  const roomCountByFaculty = useMemo(() => {
    const counts = {}
    rooms.forEach((r) => {
      const fid = r.faculty_id ?? r.faculty?.faculty_id ?? r.faculty?.id
      if (fid) counts[fid] = (counts[fid] ?? 0) + 1
    })
    return counts
  }, [rooms])

  const filteredFaculties = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return faculties
    return faculties.filter((f) =>
      [f.name, f.code, f.building].filter(Boolean).join(' ').toLowerCase().includes(q),
    )
  }, [faculties, search])

  if (!isRektorat) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <span className="inline-flex rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
          Akses Dibatasi (403)
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold text-slate-900">Khusus Admin Rektorat</h1>
        <p className="mt-2 text-sm text-slate-600">
          Halaman master data fakultas dan gedung hanya dapat diakses oleh akun Rektorat. Admin Fakultas
          hanya mengelola ruangan di gedungnya masing-masing.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/admin/rooms"
            className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            Kelola Ruangan Fakultas
          </Link>
          <Link
            to="/admin"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    )
  }

  const openCreateModal = () => {
    setEditingFaculty(null)
    setForm(emptyForm)
    setFormError('')
    setModalOpen(true)
  }

  const openEditModal = (fac) => {
    setEditingFaculty(fac)
    setForm({
      name: fac.name ?? '',
      code: fac.code ?? '',
      building: fac.building ?? '',
    })
    setFormError('')
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')

    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      building: form.building.trim(),
    }

    if (!payload.name || !payload.code || !payload.building) {
      setFormError('Nama fakultas, kode singkatan, dan nama gedung wajib diisi.')
      return
    }

    setSaving(true)
    try {
      const headers = { Authorization: `Bearer ${token}` }
      if (editingFaculty) {
        const fid = editingFaculty.faculty_id ?? editingFaculty.id
        await api.put(apiPath(`/faculties/${fid}`), payload, { headers })
        setFeedback({ type: 'success', text: `Data ${payload.code} (${payload.name}) berhasil diperbarui.` })
      } else {
        await api.post(apiPath('/faculties'), payload, { headers })
        setFeedback({ type: 'success', text: `Fakultas ${payload.code} berhasil ditambahkan.` })
      }

      setModalOpen(false)
      await fetchData()
    } catch (err) {
      const firstValidation = err.response?.data?.errors
        ? Object.values(err.response.data.errors).flat()[0]
        : null
      setFormError(firstValidation || err.response?.data?.message || 'Gagal menyimpan data fakultas.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const fid = deleteTarget.faculty_id ?? deleteTarget.id
    setDeleting(true)
    try {
      await api.delete(apiPath(`/faculties/${fid}`), {
        headers: { Authorization: `Bearer ${token}` },
      })
      setFeedback({ type: 'success', text: `Fakultas "${deleteTarget.name}" berhasil dihapus.` })
      setDeleteTarget(null)
      await fetchData()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Fakultas tidak dapat dihapus.',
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
          <span className="inline-flex rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-900">
            Master Data Rektorat
          </span>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-slate-900">Kelola 8 Fakultas & Gedung</h1>
          <p className="mt-1 text-sm text-slate-600">
            Atur daftar fakultas, kode singkatan, dan gedung yang tersedia di sistem peminjaman.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-900"
        >
          <PlusIcon className="size-4" />
          <span>Tambah Fakultas</span>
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

      {/* Search */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <label htmlFor="faculty-search" className="sr-only">
          Cari fakultas
        </label>
        <div className="relative max-w-md">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            id="faculty-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama fakultas, kode, atau gedung..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
          />
        </div>
      </div>

      {/* Grid Fakultas */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Memuat data fakultas...
        </div>
      ) : filteredFaculties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="font-bold text-slate-800">Tidak ada fakultas yang cocok</p>
          <p className="mt-1 text-sm text-slate-500">Coba kata kunci lain atau tambah fakultas baru.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredFaculties.map((fac) => {
            const fid = fac.faculty_id ?? fac.id
            const theme = facultyTheme[fac.code] ?? defaultFacultyTheme
            const logo = facultyLogos[fac.code]
            const count = roomCountByFaculty[fid] ?? 0

            return (
              <article
                key={fid}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <div
                  className="flex items-center gap-3 px-4 py-4"
                  style={{ backgroundColor: theme.bg, color: theme.fg }}
                >
                  <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-white/80 p-1.5">
                    {logo ? (
                      <img src={logo} alt={fac.code} className="size-full object-contain" />
                    ) : (
                      <span className="font-display text-lg font-bold">{fac.code}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="font-display text-xl font-extrabold leading-none">{fac.code}</span>
                    <p className="mt-1 truncate text-xs font-semibold opacity-90">{fac.building}</p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <h2 className="font-display text-base font-bold leading-snug text-slate-900">{fac.name}</h2>
                  <p className="mt-2 text-xs font-medium text-slate-500">
                    Jumlah ruangan terdaftar:{' '}
                    <strong className="text-slate-900 tabular-nums">{count} ruang</strong>
                  </p>

                  <div className="mt-auto flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => openEditModal(fac)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(fac)}
                      aria-label={`Hapus ${fac.name}`}
                      className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <TrashIcon className="size-4" />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Fakultas */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="faculty-modal-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h2 id="faculty-modal-title" className="font-display text-xl font-bold text-slate-900">
                {editingFaculty ? 'Edit Data Fakultas' : 'Tambah Fakultas Baru'}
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
              <div>
                <label htmlFor="fac-name" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Nama Fakultas <span className="text-rose-600">*</span>
                </label>
                <input
                  id="fac-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Contoh: Fakultas Teknik dan Kejuruan"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                  required
                />
              </div>

              <div>
                <label htmlFor="fac-code" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Kode Singkatan <span className="text-rose-600">*</span>
                </label>
                <input
                  id="fac-code"
                  type="text"
                  maxLength="20"
                  value={form.code}
                  onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  placeholder="Contoh: FTK"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm uppercase focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                  required
                />
              </div>

              <div>
                <label htmlFor="fac-building" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Nama Gedung <span className="text-rose-600">*</span>
                </label>
                <input
                  id="fac-building"
                  type="text"
                  value={form.building}
                  onChange={(e) => setForm((p) => ({ ...p, building: e.target.value }))}
                  placeholder="Contoh: Gedung FTK"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                  required
                />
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
                  {saving ? 'Menyimpan...' : editingFaculty ? 'Simpan Perubahan' : 'Tambah Fakultas'}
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
            <h2 className="font-display text-lg font-bold text-slate-900">Hapus Fakultas?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Anda akan menghapus <strong className="text-slate-900">{deleteTarget.name}</strong> ({deleteTarget.code}).
              Fakultas yang masih memiliki ruangan atau akun admin akan ditolak oleh sistem.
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
