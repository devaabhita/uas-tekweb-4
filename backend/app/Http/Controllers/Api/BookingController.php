<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookingResource;
use App\Models\Booking;
use App\Models\Room;
use App\Models\User;
use App\Services\RoomAvailabilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class BookingController extends Controller
{
    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
    ) {}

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

        $bookings = $this->availabilityService->getApprovedBookingsForRooms($roomIds, $startDate, $endDate);

        $response = ['data' => $bookings];
        if (count($roomIds) === 1 && $startDate === $endDate) {
            $slots = $bookings->map(fn (array $b) => [
                'start_time' => $b['start_time'],
                'end_time' => $b['end_time'],
            ])->all();

            $response['operational_hours'] = [
                'start_time' => RoomAvailabilityService::OPEN_TIME,
                'end_time' => RoomAvailabilityService::CLOSE_TIME,
            ];
            $response['available_windows'] = $this->availabilityService->computeAvailableWindows($slots);
        }

        return response()->json($response);
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = Booking::with([
            'user:id,name,email,role',
            'rooms.faculty',
            'rooms.category',
        ])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')));

        if (! $user->isRektorat()) {
            if ($user->isAdmin()) {
                $query->whereHas('rooms', fn ($q) => $q->where('faculty_id', $user->faculty_id));
            } else {
                $query->where('user_id', $user->id);
            }
        }

        return response()->json(
            BookingResource::collection($query->latest('booking_id')->get())
        );
    }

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
            'start_time' => ['required', Rule::in(RoomAvailabilityService::sessionStartTimes())],
            'end_time' => ['required', Rule::in(RoomAvailabilityService::sessionEndTimes())],
            'participants' => 'required|integer|min:1',
            'notes' => 'nullable|string|max:1000',
        ], [
            'start_time.in' => 'Jam mulai harus sesuai jadwal sesi kuliah A–P (07:30–22:30 WITA).',
            'end_time.in' => 'Jam selesai harus sesuai jadwal sesi kuliah A–P (08:20–23:20 WITA).',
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

        $startTime = $this->availabilityService->normalizeTime($validated['start_time']);
        $endTime = $this->availabilityService->normalizeTime($validated['end_time']);

        $result = DB::transaction(function () use ($request, $validated, $roomIds, $startTime, $endTime) {
            $conflict = $this->availabilityService->findConflictingBooking(
                $roomIds,
                $validated['start_date'],
                $validated['end_date'],
                $startTime,
                $endTime,
            );

            if ($conflict) {
                return ['conflict' => $conflict];
            }

            $booking = Booking::create([
                'user_id' => $request->user()->id,
                'booking_code' => $this->generateUniqueBookingCode(),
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
                'message' => $this->availabilityService->formatConflictMessage($result['conflict']),
            ], 422);
        }

        $booking = $result['booking']->load(['user:id,name,email,role', 'rooms.faculty', 'rooms.category']);

        return response()->json([
            'message' => 'Pengajuan peminjaman berhasil dikirim',
            'data' => new BookingResource($booking),
        ], 201);
    }

    public function updateStatus(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizeBookingDecision($request->user(), $booking);

        $validated = $request->validate([
            'status' => 'required|in:approved,rejected',
            'admin_note' => 'nullable|string|max:500',
        ]);

        if ($validated['status'] === 'approved') {
            $conflict = DB::transaction(function () use ($booking, $validated) {
                $roomIds = $booking->rooms()->pluck('rooms.room_id')->all();
                $conflict = $this->availabilityService->findConflictingBooking(
                    $roomIds,
                    $booking->start_date,
                    $booking->end_date,
                    $this->availabilityService->normalizeTime((string) $booking->start_time),
                    $this->availabilityService->normalizeTime((string) $booking->end_time),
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
                    'message' => $this->availabilityService->formatConflictMessage($conflict),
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
            'data' => new BookingResource($booking),
        ]);
    }

    private function generateUniqueBookingCode(): string
    {
        do {
            $code = 'BK-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4));
        } while (Booking::where('booking_code', $code)->exists());

        return $code;
    }

    private function authorizeBookingDecision(User $user, Booking $booking): void
    {
        abort_unless($user->isAdmin(), 403, 'Hanya admin yang boleh memproses pengajuan booking.');

        if ($user->isRektorat()) {
            return;
        }

        $belongsToFaculty = $booking->rooms()->where('faculty_id', $user->faculty_id)->exists();
        abort_unless($belongsToFaculty, 403, 'Anda tidak memiliki akses untuk pengajuan fakultas lain.');
    }
}
