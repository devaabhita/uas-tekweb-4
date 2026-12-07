import {
  SESSION_END_OPTIONS,
  SESSION_START_OPTIONS,
  todayISO,
} from '../utils/bookingValidation.js'

export default function BookingScheduleFields({
  form,
  errors,
  approvedSlots,
  conflictingSlot,
  capacityTotal,
  onFieldChange,
  onClearError,
}) {
  const inputBorder = (field) => (errors[field] ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300')

  return (
    <>
      <div>
        <label htmlFor="bf-tgl-mulai" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Tanggal Mulai <span className="text-rose-600">*</span>
        </label>
        <input
          id="bf-tgl-mulai"
          type="date"
          min={todayISO()}
          value={form.tanggalMulai}
          onChange={(e) => onFieldChange('tanggalMulai', e.target.value)}
          className={`w-full rounded-lg border px-3.5 py-2 text-sm ${inputBorder('tanggalMulai')}`}
        />
        {errors.tanggalMulai && (
          <p className="mt-1 text-xs font-medium text-rose-600">{errors.tanggalMulai}</p>
        )}
      </div>

      <div>
        <label htmlFor="bf-tgl-selesai" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Tanggal Selesai <span className="text-rose-600">*</span>
        </label>
        <input
          id="bf-tgl-selesai"
          type="date"
          min={form.tanggalMulai || todayISO()}
          value={form.tanggalSelesai}
          onChange={(e) => onFieldChange('tanggalSelesai', e.target.value)}
          className={`w-full rounded-lg border px-3.5 py-2 text-sm ${inputBorder('tanggalSelesai')}`}
        />
        {errors.tanggalSelesai && (
          <p className="mt-1 text-xs font-medium text-rose-600">{errors.tanggalSelesai}</p>
        )}
      </div>

      <div>
        <label htmlFor="bf-jam-mulai" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Jam Mulai <span className="text-rose-600">*</span>
        </label>
        <select
          id="bf-jam-mulai"
          value={form.jamMulai}
          onChange={(e) => {
            onFieldChange('jamMulai', e.target.value)
            onClearError('jamSelesai')
          }}
          className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm ${inputBorder('jamMulai')}`}
        >
          {SESSION_START_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {errors.jamMulai && (
          <p className="mt-1 text-xs font-medium text-rose-600">{errors.jamMulai}</p>
        )}
      </div>

      <div>
        <label htmlFor="bf-jam-selesai" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Jam Selesai <span className="text-rose-600">*</span>
        </label>
        <select
          id="bf-jam-selesai"
          value={form.jamSelesai}
          onChange={(e) => {
            onFieldChange('jamSelesai', e.target.value)
            onClearError('jamMulai')
          }}
          className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm ${inputBorder('jamSelesai')}`}
        >
          {SESSION_END_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {errors.jamSelesai && (
          <p className="mt-1 text-xs font-medium text-rose-600">{errors.jamSelesai}</p>
        )}
      </div>

      {approvedSlots.length > 0 && (
        <div
          className={`sm:col-span-2 rounded-xl border p-3.5 text-xs ${
            conflictingSlot
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <p className="font-bold">
            {conflictingSlot
              ? 'Jadwal yang Anda pilih bentrok dengan booking yang sudah disetujui:'
              : 'Jadwal yang sudah terisi (disetujui admin) pada tanggal dipilih:'}
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {approvedSlots.map((slot) => (
              <li key={slot.booking_id}>
                <strong>{(slot.rooms ?? []).map((r) => r.name).join(', ')}</strong>:{' '}
                {slot.start_date === slot.end_date
                  ? slot.start_date
                  : `${slot.start_date} s.d. ${slot.end_date}`}{' '}
                pukul {slot.start_time} – {slot.end_time}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="sm:col-span-2">
        <label htmlFor="bf-peserta" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Perkiraan Jumlah Peserta <span className="text-rose-600">*</span>
        </label>
        <input
          id="bf-peserta"
          type="number"
          min="1"
          value={form.jumlahPeserta}
          onChange={(e) => onFieldChange('jumlahPeserta', e.target.value)}
          className={`w-full rounded-lg border px-3.5 py-2 text-sm ${inputBorder('jumlahPeserta')}`}
        />
        <p className="mt-1 text-xs text-slate-500">
          Total kapasitas gabungan ruangan dipilih: {capacityTotal} orang.
        </p>
        {errors.jumlahPeserta && (
          <p className="mt-1 text-xs font-medium text-rose-600">{errors.jumlahPeserta}</p>
        )}
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="bf-catatan" className="mb-1.5 block text-sm font-semibold text-slate-700">
          Kebutuhan Tambahan / Catatan (opsional)
        </label>
        <textarea
          id="bf-catatan"
          rows="3"
          value={form.catatan}
          onChange={(e) => onFieldChange('catatan', e.target.value)}
          placeholder="Contoh: Butuh tambahan mikrofon nirkabel atau akses gedung di hari Sabtu."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
        />
      </div>
    </>
  )
}
