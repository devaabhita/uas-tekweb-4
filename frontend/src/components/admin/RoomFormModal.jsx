import { XIcon } from '../Icons.jsx'
import { layoutTypes } from '../../utils/constants.js'

export default function RoomFormModal({
  open,
  editingRoom,
  isRektorat,
  faculty,
  faculties,
  categories,
  form,
  setForm,
  previewUrl,
  formError,
  saving,
  onFileChange,
  onClose,
  onSubmit,
}) {
  if (!open) return null

  return (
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
            onClick={onClose}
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

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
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
                onChange={onFileChange}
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
              onClick={onClose}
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
  )
}
