<?php

namespace App\Http\Controllers\Api;

use App\Actions\CreateBooking;
use App\Enums\BookingStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBookingRequest;
use App\Http\Resources\BookingResource;
use App\Models\Booking;
use App\Models\User;
use App\Services\RoomAvailabilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class BookingController extends Controller
{
    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
        private readonly CreateBooking $createBooking,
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

    public function store(StoreBookingRequest $request): JsonResponse
    {
        $booking = $this->createBooking->execute($request->user(), $request->validated());

        return response()->json([
            'message' => 'Pengajuan peminjaman berhasil dikirim',
            'data' => new BookingResource($booking),
        ], 201);
    }

    public function updateStatus(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizeBookingDecision($request->user(), $booking);

        $validated = $request->validate([
            'status' => ['required', Rule::in([BookingStatus::Approved->value, BookingStatus::Rejected->value])],
            'admin_note' => 'nullable|string|max:500',
        ]);

        $conflict = DB::transaction(function () use ($booking, $validated) {
            if ($validated['status'] === BookingStatus::Approved->value) {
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

        $booking->load(['user:id,name,email,role', 'rooms.faculty', 'rooms.category']);

        return response()->json([
            'message' => 'Status pengajuan berhasil diperbarui',
            'data' => new BookingResource($booking),
        ]);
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
