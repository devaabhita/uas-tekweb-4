export default function BookingBorrowerFields({ form, errors, onFieldChange }) {
  const inputBorder = (field) => (errors[field] ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300')

  return (
    <>
      <div>
        <label htmlFor="bf-nama" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Nama Lengkap <span className="text-rose-600">*</span>
        </label>
        <input
          id="bf-nama"
          type="text"
          value={form.nama}
          onChange={(e) => onFieldChange('nama', e.target.value)}
          placeholder="Nama penanggung jawab"
          className={`w-full rounded-lg border px-3.5 py-2 text-sm ${inputBorder('nama')}`}
        />
        {errors.nama && <p className="mt-1 text-xs font-medium text-rose-600">{errors.nama}</p>}
      </div>

      <div>
        <label htmlFor="bf-identitas" className="mb-1.5 block text-sm font-semibold text-slate-700">
          NIM / NIP <span className="text-rose-600">*</span>
        </label>
        <input
          id="bf-identitas"
          type="text"
          value={form.identitas}
          onChange={(e) => onFieldChange('identitas', e.target.value)}
          placeholder="Contoh: 2215051001"
          className={`w-full rounded-lg border px-3.5 py-2 text-sm ${inputBorder('identitas')}`}
        />
        {errors.identitas && (
          <p className="mt-1 text-xs font-medium text-rose-600">{errors.identitas}</p>
        )}
      </div>

      <div>
        <label htmlFor="bf-email" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Email Aktif <span className="text-rose-600">*</span>
        </label>
        <input
          id="bf-email"
          type="email"
          value={form.email}
          onChange={(e) => onFieldChange('email', e.target.value)}
          placeholder="nama@undiksha.ac.id"
          className={`w-full rounded-lg border px-3.5 py-2 text-sm ${inputBorder('email')}`}
        />
        {errors.email && <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p>}
      </div>

      <div>
        <label htmlFor="bf-telepon" className="mb-1.5 block text-sm font-semibold text-slate-700">
          No. WhatsApp / HP <span className="text-rose-600">*</span>
        </label>
        <input
          id="bf-telepon"
          type="tel"
          value={form.telepon}
          onChange={(e) => onFieldChange('telepon', e.target.value)}
          placeholder="081234567890"
          className={`w-full rounded-lg border px-3.5 py-2 text-sm ${inputBorder('telepon')}`}
        />
        {errors.telepon && <p className="mt-1 text-xs font-medium text-rose-600">{errors.telepon}</p>}
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="bf-unit" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Organisasi / Unit / Fakultas Asal <span className="text-rose-600">*</span>
        </label>
        <input
          id="bf-unit"
          type="text"
          value={form.unit}
          onChange={(e) => onFieldChange('unit', e.target.value)}
          placeholder="Contoh: BEM FTK / HMJ Teknik Informatika"
          className={`w-full rounded-lg border px-3.5 py-2 text-sm ${inputBorder('unit')}`}
        />
        {errors.unit && <p className="mt-1 text-xs font-medium text-rose-600">{errors.unit}</p>}
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="bf-kegiatan" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Nama Kegiatan / Keperluan <span className="text-rose-600">*</span>
        </label>
        <input
          id="bf-kegiatan"
          type="text"
          value={form.kegiatan}
          onChange={(e) => onFieldChange('kegiatan', e.target.value)}
          placeholder="Contoh: Seminar Nasional Teknologi Pendidikan"
          className={`w-full rounded-lg border px-3.5 py-2 text-sm ${inputBorder('kegiatan')}`}
        />
        {errors.kegiatan && (
          <p className="mt-1 text-xs font-medium text-rose-600">{errors.kegiatan}</p>
        )}
      </div>
    </>
  )
}
