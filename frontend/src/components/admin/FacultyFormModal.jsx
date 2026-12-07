import { XIcon } from '../Icons.jsx'

export default function FacultyFormModal({
  open,
  editingFaculty,
  form,
  setForm,
  formError,
  saving,
  onClose,
  onSubmit,
}) {
  if (!open) return null

  return (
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
              {saving ? 'Menyimpan...' : editingFaculty ? 'Simpan Perubahan' : 'Tambah Fakultas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
