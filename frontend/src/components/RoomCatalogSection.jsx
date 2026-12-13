import AiAlternativeBox from './AiAlternativeBox.jsx'
import Pagination from './Pagination.jsx'
import RoomCard from './RoomCard.jsx'

export default function RoomCatalogSection({
  listRef,
  loading,
  loadError,
  unavailableMatch,
  resultsCount,
  pagedResults,
  page,
  totalPages,
  onPageChange,
  onReset,
}) {
  return (
    <section
      ref={listRef}
      aria-label="Daftar ruangan"
      className="mx-auto max-w-7xl scroll-mt-20 px-3 pb-16 pt-4 sm:px-6 sm:pt-6 lg:px-8"
    >
      {unavailableMatch && (
        <AiAlternativeBox key={unavailableMatch.room_id} room={unavailableMatch} />
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-600">
          Memuat daftar ruangan...
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-6 py-16 text-center">
          <h2 className="text-xl font-bold text-rose-900">Gagal memuat data ruangan</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-rose-700">
            Pastikan server backend Laravel berjalan di alamat API yang benar, lalu muat ulang
            halaman.
          </p>
        </div>
      ) : resultsCount > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3">
            {pagedResults.map((room) => (
              <RoomCard key={room.room_id} room={room} />
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onChange={onPageChange} />
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <h2 className="text-xl font-bold">Tidak ada ruangan yang cocok</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Coba kata kunci lain, atau pilih fakultas dan kategori yang berbeda.
          </p>
          <button
            type="button"
            onClick={onReset}
            className="mt-5 rounded-lg bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            Reset filter
          </button>
        </div>
      )}
    </section>
  )
}
