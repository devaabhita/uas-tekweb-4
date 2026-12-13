<?php

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\RoomStatus;
use App\Models\Booking;
use App\Models\Room;
use Illuminate\Support\Collection;

class RoomAvailabilityService
{
    public const OPEN_TIME = '07:30';

    public const CLOSE_TIME = '23:20';

    public const LECTURE_SESSIONS = [
        ['code' => 'A', 'start_time' => '07:30', 'end_time' => '08:20'],
        ['code' => 'B', 'start_time' => '08:30', 'end_time' => '09:20'],
        ['code' => 'C', 'start_time' => '09:30', 'end_time' => '10:20'],
        ['code' => 'D', 'start_time' => '10:30', 'end_time' => '11:20'],
        ['code' => 'E', 'start_time' => '11:30', 'end_time' => '12:20'],
        ['code' => 'F', 'start_time' => '12:30', 'end_time' => '13:20'],
        ['code' => 'G', 'start_time' => '13:20', 'end_time' => '14:20'],
        ['code' => 'H', 'start_time' => '14:30', 'end_time' => '15:20'],
        ['code' => 'I', 'start_time' => '15:30', 'end_time' => '16:20'],
        ['code' => 'J', 'start_time' => '16:30', 'end_time' => '17:20'],
        ['code' => 'K', 'start_time' => '17:30', 'end_time' => '18:20'],
        ['code' => 'L', 'start_time' => '18:30', 'end_time' => '19:20'],
        ['code' => 'M', 'start_time' => '19:30', 'end_time' => '20:20'],
        ['code' => 'N', 'start_time' => '20:30', 'end_time' => '21:20'],
        ['code' => 'O', 'start_time' => '21:30', 'end_time' => '22:20'],
        ['code' => 'P', 'start_time' => '22:30', 'end_time' => '23:20'],
    ];

    /**
     * @return array<int, string>
     */
    public static function sessionStartTimes(): array
    {
        return array_column(self::LECTURE_SESSIONS, 'start_time');
    }

    /**
     * @return array<int, string>
     */
    public static function sessionEndTimes(): array
    {
        return array_column(self::LECTURE_SESSIONS, 'end_time');
    }

    public function normalizeTime(string $time): string
    {
        return strlen($time) === 5 ? "{$time}:00" : $time;
    }

    public function findConflictingBooking(
        array $roomIds,
        string $startDate,
        string $endDate,
        string $startTime,
        string $endTime,
        ?int $ignoreBookingId = null,
    ): ?Booking {
        return Booking::with(['rooms' => fn ($q) => $q->whereIn('rooms.room_id', $roomIds)])
            ->where('status', BookingStatus::Approved)
            ->when($ignoreBookingId, fn ($q) => $q->where('booking_id', '!=', $ignoreBookingId))
            ->where('start_date', '<=', $endDate)
            ->where('end_date', '>=', $startDate)
            ->where('start_time', '<', $endTime)
            ->where('end_time', '>', $startTime)
            ->whereHas('rooms', fn ($q) => $q->whereIn('rooms.room_id', $roomIds))
            ->first();
    }

    public function formatConflictMessage(Booking $conflict): string
    {
        $roomNames = $conflict->rooms->pluck('name')->implode(', ');
        $start = substr((string) $conflict->start_time, 0, 5);
        $end = substr((string) $conflict->end_time, 0, 5);

        return "Ruangan {$roomNames} sudah dibooking dan disetujui pada {$conflict->start_date} s.d. {$conflict->end_date} pukul {$start}–{$end}. Silakan pilih jam atau ruangan lain.";
    }

    public function getApprovedBookingsForRooms(array $roomIds, string $startDate, string $endDate): Collection
    {
        if (empty($roomIds)) {
            return collect();
        }

        return Booking::with([
            'rooms' => fn ($q) => $q->whereIn('rooms.room_id', $roomIds)->select('rooms.room_id', 'rooms.name'),
        ])
            ->where('status', BookingStatus::Approved)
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
    }

    /**
     * Ambil slot terpakai (status approved) yang dikelompokkan berdasarkan room_id untuk satu tanggal.
     *
     * @param  array<int>  $roomIds
     * @return array<int, array<int, array{booking_id: int, start_time: string, end_time: string}>>
     */
    public function getBookedSlotsByRoom(array $roomIds, string $date): array
    {
        if (empty($roomIds)) {
            return [];
        }

        $bookings = Booking::with([
            'rooms' => fn ($q) => $q->whereIn('rooms.room_id', $roomIds)->select('rooms.room_id'),
        ])
            ->where('status', 'approved')
            ->where('start_date', '<=', $date)
            ->where('end_date', '>=', $date)
            ->whereHas('rooms', fn ($q) => $q->whereIn('rooms.room_id', $roomIds))
            ->orderBy('start_time')
            ->get();

        $grouped = [];
        foreach ($bookings as $booking) {
            $slot = [
                'booking_id' => $booking->booking_id,
                'start_time' => substr((string) $booking->start_time, 0, 5),
                'end_time' => substr((string) $booking->end_time, 0, 5),
            ];

            foreach ($booking->rooms as $room) {
                $grouped[$room->room_id][] = $slot;
            }
        }

        return $grouped;
    }

    /**
     * Hitung rentang waktu kosong dalam jam operasional kampus berdasarkan slot yang sudah terpakai.
     *
     * @param  array<int, array{start_time: string, end_time: string}>  $bookedSlots
     * @return array<int, array{start_time: string, end_time: string}>
     */
    public function computeAvailableWindows(
        array $bookedSlots,
        string $openTime = self::OPEN_TIME,
        string $closeTime = self::CLOSE_TIME,
    ): array {
        if (empty($bookedSlots)) {
            return [['start_time' => $openTime, 'end_time' => $closeTime]];
        }

        usort($bookedSlots, fn (array $a, array $b) => strcmp($a['start_time'], $b['start_time']));

        $windows = [];
        $cursor = $openTime;

        foreach ($bookedSlots as $slot) {
            $start = $slot['start_time'];
            $end = $slot['end_time'];

            if ($end <= $cursor) {
                continue;
            }

            if ($start >= $closeTime) {
                break;
            }

            if ($start > $cursor) {
                $windows[] = [
                    'start_time' => $cursor,
                    'end_time' => min($start, $closeTime),
                ];
            }

            $cursor = max($cursor, min($end, $closeTime));
        }

        if ($cursor < $closeTime) {
            $windows[] = [
                'start_time' => $cursor,
                'end_time' => $closeTime,
            ];
        }

        return $windows;
    }

    public function buildRoomAvailabilitySummary(Room $room, string $date, array $bookedSlots): array
    {
        $isActive = $room->status === RoomStatus::Available;

        return [
            'date' => $date,
            'operational_hours' => [
                'start_time' => self::OPEN_TIME,
                'end_time' => self::CLOSE_TIME,
            ],
            'is_room_active' => $isActive,
            'booked_slots' => array_values($bookedSlots),
            'available_windows' => $isActive ? $this->computeAvailableWindows($bookedSlots) : [],
        ];
    }

    /**
     * Lampirkan ringkasan ketersediaan ke koleksi ruangan dalam satu query tanpa N+1.
     */
    public function attachAvailabilityToRooms(Collection $rooms, string $date): Collection
    {
        $roomIds = $rooms->pluck('room_id')->filter()->values()->all();
        $slotsByRoom = $this->getBookedSlotsByRoom($roomIds, $date);

        return $rooms->each(function (Room $room) use ($date, $slotsByRoom) {
            $bookedSlots = $slotsByRoom[$room->room_id] ?? [];
            $room->setAttribute('availability', $this->buildRoomAvailabilitySummary($room, $date, $bookedSlots));
        });
    }

    public function hasTimeConflict(array $bookedSlots, ?string $startTime, ?string $endTime): bool
    {
        if (! $startTime || ! $endTime || $endTime <= $startTime) {
            return false;
        }

        foreach ($bookedSlots as $slot) {
            if ($slot['start_time'] < $endTime && $slot['end_time'] > $startTime) {
                return true;
            }
        }

        return false;
    }
}
