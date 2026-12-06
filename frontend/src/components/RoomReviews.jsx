import { useState } from 'react'
import StarRow from './StarRow.jsx'

export default function RoomReviews({ reviews, averageRating, onAddReview }) {
  const [reviewerName, setReviewerName] = useState('')
  const [reviewerUnit, setReviewerUnit] = useState('')
  const [ratingInput, setRatingInput] = useState(5)
  const [commentInput, setCommentInput] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [reviewSubmitted, setReviewSubmitted] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setReviewError('')
    setReviewSubmitted(false)

    if (reviewerName.trim().length < 2) {
      setReviewError('Nama pengulas minimal 2 karakter.')
      return
    }
    if (commentInput.trim().length < 8) {
      setReviewError('Ulasan minimal 8 karakter agar informatif.')
      return
    }

    onAddReview({
      id: Date.now(),
      author: reviewerName.trim(),
      unit: reviewerUnit.trim() || 'Civitas Akademika',
      rating: ratingInput,
      comment: commentInput.trim(),
      date: new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    })

    setReviewerName('')
    setReviewerUnit('')
    setRatingInput(5)
    setCommentInput('')
    setReviewSubmitted(true)
  }

  return (
    <section aria-labelledby="ulasan-heading" className="mt-8 grid gap-6 lg:grid-cols-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
        <h2 id="ulasan-heading" className="font-display text-lg font-bold text-slate-900">
          Beri Rating & Ulasan
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Bagikan pengalaman Anda menggunakan ruangan ini untuk membantu peminjam lain.
        </p>

        {reviewError && (
          <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
            {reviewError}
          </div>
        )}

        {reviewSubmitted && (
          <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            Terima kasih! Ulasan Anda berhasil ditambahkan.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Rating Ruangan</span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingInput(star)}
                  aria-label={`Beri ${star} bintang`}
                  className="rounded-lg p-1 transition-transform hover:scale-110"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className={`size-7 ${star <= ratingInput ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-300'}`}
                    aria-hidden="true"
                  >
                    <path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z" />
                  </svg>
                </button>
              ))}
              <span className="ml-2 text-xs font-bold text-slate-700">{ratingInput}/5</span>
            </div>
          </div>

          <div>
            <label htmlFor="rev-name" className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Anda <span className="text-rose-600">*</span>
            </label>
            <input
              id="rev-name"
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="Nama mahasiswa / dosen / panitia"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
              required
            />
          </div>

          <div>
            <label htmlFor="rev-unit" className="mb-1 block text-xs font-semibold text-slate-700">
              Organisasi / Jurusan (opsional)
            </label>
            <input
              id="rev-unit"
              type="text"
              value={reviewerUnit}
              onChange={(e) => setReviewerUnit(e.target.value)}
              placeholder="Contoh: HMJ TI / UKM Musik"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
            />
          </div>

          <div>
            <label htmlFor="rev-comment" className="mb-1 block text-xs font-semibold text-slate-700">
              Ulasan <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="rev-comment"
              rows="3"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Tulis kondisi fasilitas, kenyamanan, atau catatan pemakaian..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-900"
          >
            Kirim Ulasan
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              Ulasan Pengguna ({reviews.length})
            </h3>
            <p className="text-xs text-slate-500">Penilaian dari kegiatan sebelumnya.</p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2">
            <span className="font-display text-2xl font-extrabold text-amber-700">{averageRating}</span>
            <div className="text-xs">
              <StarRow value={Math.round(Number(averageRating))} size="size-3.5" />
              <p className="font-medium text-amber-800">dari 5 bintang</p>
            </div>
          </div>
        </div>

        <ul className="mt-4 space-y-4">
          {reviews.map((rev) => (
            <li key={rev.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{rev.author}</p>
                  <p className="text-xs text-slate-500">
                    {rev.unit} · {rev.date}
                  </p>
                </div>
                <StarRow value={rev.rating} />
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-700">{rev.comment}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
