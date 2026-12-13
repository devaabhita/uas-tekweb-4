<?php

namespace App\Actions;

use App\Enums\BookingStatus;
use App\Enums\RoomStatus;
use App\Models\Booking;
use App\Models\Room;
use App\Models\User;
use App\Services\RoomAvailabilityService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CreateBooking
{
    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
    ) {}

    /**
     * Validasi ketersediaan ruangan, cek bentrok jadwal, lalu simpan booking baru dalam transaksi.
     *
     * @param  array<string, mixed>  $validated
     *
     * @throws ValidationException
     */
    public function execute(User $user, array $validated): Booking
    {
        $roomIds = array_map('intval', $validated['room_ids']);
        $rooms = Room::whereIn('room_id', $roomIds)->get();

        $unavailable = $rooms->first(fn (Room $room) => $room->status !== RoomStatus::Available);
        if ($unavailable) {
            throw ValidationException::withMessages([
                'room_ids' => ["Ruangan {$unavailable->name} sedang tidak tersedia untuk dibooking."],
            ]);
        }

        $startTime = $this->availabilityService->normalizeTime($validated['start_time']);
        $endTime = $this->availabilityService->normalizeTime($validated['end_time']);

        return DB::transaction(function () use ($user, $validated, $roomIds, $startTime, $endTime) {
            $conflict = $this->availabilityService->findConflictingBooking(
                $roomIds,
                $validated['start_date'],
                $validated['end_date'],
                $startTime,
                $endTime,
            );

            if ($conflict) {
                throw ValidationException::withMessages([
                    'room_ids' => [$this->availabilityService->formatConflictMessage($conflict)],
                ]);
            }

            $booking = Booking::create([
                'user_id' => $user->id,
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
                'status' => BookingStatus::Pending,
            ]);

            $booking->rooms()->attach($roomIds);

            return $booking->load(['user:id,name,email,role', 'rooms.faculty', 'rooms.category']);
        });
    }

    private function generateUniqueBookingCode(): string
    {
        do {
            $code = 'BK-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4));
        } while (Booking::where('booking_code', $code)->exists());

        return $code;
    }
}
