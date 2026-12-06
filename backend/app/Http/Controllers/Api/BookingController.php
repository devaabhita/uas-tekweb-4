<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Room;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BookingController extends Controller
{
    // GET /api/bookings/availability?room_ids[]=1&start_date=2026-12-10&end_date=2026-12-10
    // Mengembalikan slot jadwal yang sudah disetujui ('approved') untuk ruangan & tanggal tertentu.
    public function availability(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'room_ids' => 'required|array|min:1',
            'room_ids.*' => 'required|integer|exists:rooms,room_id',
            'start_date' => 'required|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
        ]);

        $roomIds = array_map('intval', $validated['room_ids']);
        $startDate = $validated['start_date'];
        $endDate = $validated['end_date'] ?? $startDate;

        $bookings = Booking::with(['rooms' => fn ($q) => $q->whereIn('rooms.room_id', $roomIds)->select('rooms.room_id', 'rooms.name')])
            ->where('status', 'approved')
            ->where('start_date', '<=', $endDate)
            ->where('end_date', '>=', $startDate)
            ->whereHas('rooms', fn ($q) => $q->whereIn('rooms.room_id', $roomIds))
            ->orderBy('start_date')
            ->orderBy('start_time')
            ->get()
            ->map(fn (Booking $booking) => [
                'booking_id' => $booking->booking_id,
                'start_date' => $booking->start_date,
                'end_date' => $booking->end_date,
                'start_time' => substr((string) $booking->start_time, 0, 5),
                'end_time' => substr((string) $booking->end_time, 0, 5),
                'rooms' => $booking->rooms->map(fn (Room $room) => [
                    'room_id' => $room->room_id,
                    'name' => $room->name,
                ])->values(),
            ])
            ->values();

        return response()->json(['data' => $bookings]);
    }

    // GET /api/bookings (butuh token)
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = Booking::with([
            'user:id,name,email,role',
            'rooms.faculty',
            'rooms.category',
        ])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')));

        if ($user->isRektorat()) {
            // Rektorat melihat seluruh pengajuan lintas fakultas
        } elseif ($user->isAdmin()) {
            $query->whereHas('rooms', fn ($q) => $q->where('faculty_id', $user->faculty_id));
        } else {
            $query->where('user_id', $user->id);
        }

        return response()->json($query->latest('booking_id')->get());
    }

    // POST /api/bookings (butuh token)
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'room_ids' => 'required|array|min:1',
            'room_ids.*' => 'required|integer|distinct|exists:rooms,room_id',
            'borrower_name' => 'required|string|min:3|max:150',
            'identity_number' => 'required|string|min:5|max:50',
            'email' => 'required|email|max:150',
            'phone' => 'required|string|min:9|max:30',
            'unit' => 'required|string|min:2|max:150',
            'activity_name' => 'required|string|min:5|max:200',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'start_time' => ['required', 'regex:/^([01]\d|2[0-3]):(00|30)$/'],
            'end_time' => ['required', 'regex:/^([01]\d|2[0-3]):(00|30)$/'],
            'participants' => 'required|integer|min:1',
            'notes' => 'nullable|string|max:1000',
        ], [
            'start_time.regex' => 'Jam mulai hanya boleh menggunakan menit 00 atau 30.',
            'end_time.regex' => 'Jam selesai hanya boleh menggunakan menit 00 atau 30.',
        ]);

        if ($validated['end_time'] <= $validated['start_time']) {
            return response()->json([
                'message' => 'Jam selesai harus lebih akhir daripada jam mulai.',
            ], 422);
        }

        $roomIds = array_map('intval', $validated['room_ids']);
        $rooms = Room::whereIn('room_id', $roomIds)->get();
        $unavailable = $rooms->first(fn (Room $room) => $room->status !== 'available');
        if ($unavailable) {
            return response()->json([
                'message' => "Ruangan {$unavailable->name} sedang tidak tersedia untuk dibooking.",
            ], 422);
        }

        $startTime = $this->normalizeTime($validated['start_time']);
        $endTime = $this->normalizeTime($validated['end_time']);

        $result = DB::transaction(function () use ($request, $validated, $roomIds, $startTime, $endTime) {
            $conflict = $this->findConflictingBooking(
                $roomIds,
                $validated['start_date'],
                $validated['end_date'],
                $startTime,
                $endTime,
            );

            if ($conflict) {
                return ['conflict' => $conflict];
            }

            $code = 'BK-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4));
            while (Booking::where('booking_code', $code)->exists()) {
                $code = 'BK-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4));
            }

            $booking = Booking::create([
                'user_id' => $request->user()->id,
                'booking_code' => $code,
                'borrower_name' => $validated['borrower_name'],
                'identity_number' => $validated['identity_number'],
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'unit' => $validated['unit'],
                'activity_name' => $validated['activity_name'],
                'start_date' => $validated['start_date'],
                'end_date' => $validated['end_date'],
                'start_time' => $startTime,
                'end_time' => $endTime,
                'participants' => $validated['participants'],
                'notes' => $validated['notes'] ?? null,
                'status' => 'pending',
            ]);

            $booking->rooms()->attach($roomIds);

            return ['booking' => $booking];
        });

        if (isset($result['conflict'])) {
            return response()->json([
                'message' => $this->formatConflictMessage($result['conflict']),
            ], 422);
        }

        $booking = $result['booking']->load(['user:id,name,email,role', 'rooms.faculty', 'rooms.category']);

        return response()->json([
            'message' => 'Pengajuan peminjaman berhasil dikirim',
            'data' => $booking,
        ], 201);
    }

    // PATCH /api/bookings/{booking}/status (khusus admin_fakultas atau rektorat)
    public function updateStatus(Request $request, Booking $booking): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isAdmin(), 403, 'Hanya admin yang boleh memproses pengajuan booking.');

        if (! $user->isRektorat()) {
            $belongsToFaculty = $booking->rooms()->where('faculty_id', $user->faculty_id)->exists();
            abort_unless($belongsToFaculty, 403, 'Anda tidak memiliki akses untuk pengajuan fakultas lain.');
        }

        $validated = $request->validate([
            'status' => 'required|in:approved,rejected',
            'admin_note' => 'nullable|string|max:500',
        ]);

        if ($validated['status'] === 'approved') {
            $conflict = DB::transaction(function () use ($booking, $validated) {
                $roomIds = $booking->rooms()->pluck('rooms.room_id')->all();
                $conflict = $this->findConflictingBooking(
                    $roomIds,
                    $booking->start_date,
                    $booking->end_date,
                    $this->normalizeTime((string) $booking->start_time),
                    $this->normalizeTime((string) $booking->end_time),
                    $booking->booking_id,
                );

                if ($conflict) {
                    return $conflict;
                }

                $booking->update([
                    'status' => $validated['status'],
                    'admin_note' => $validated['admin_note'] ?? null,
                ]);

                return null;
            });

            if ($conflict) {
                return response()->json([
                    'message' => $this->formatConflictMessage($conflict),
                ], 422);
            }
        } else {
            $booking->update([
                'status' => $validated['status'],
                'admin_note' => $validated['admin_note'] ?? null,
            ]);
        }

        $booking->load(['user:id,name,email,role', 'rooms.faculty', 'rooms.category']);

        return response()->json([
            'message' => 'Status pengajuan berhasil diperbarui',
            'data' => $booking,
        ]);
    }

    private function normalizeTime(string $time): string
    {
        return strlen($time) === 5 ? "{$time}:00" : $time;
    }

    private function findConflictingBooking(
        array $roomIds,
        string $startDate,
        string $endDate,
        string $startTime,
        string $endTime,
        ?int $ignoreBookingId = null,
    ): ?Booking {
        return Booking::with(['rooms' => fn ($q) => $q->whereIn('rooms.room_id', $roomIds)])
            ->where('status', 'approved')
            ->when($ignoreBookingId, fn ($q) => $q->where('booking_id', '!=', $ignoreBookingId))
            ->where('start_date', '<=', $endDate)
            ->where('end_date', '>=', $startDate)
            ->where('start_time', '<', $endTime)
            ->where('end_time', '>', $startTime)
            ->whereHas('rooms', fn ($q) => $q->whereIn('rooms.room_id', $roomIds))
            ->first();
    }

    private function formatConflictMessage(Booking $conflict): string
    {
        $roomNames = $conflict->rooms->pluck('name')->implode(', ');
        $start = substr((string) $conflict->start_time, 0, 5);
        $end = substr((string) $conflict->end_time, 0, 5);

        return "Ruangan {$roomNames} sudah dibooking dan disetujui pada {$conflict->start_date} s.d. {$conflict->end_date} pukul {$start}–{$end}. Silakan pilih jam atau ruangan lain.";
    }
}
