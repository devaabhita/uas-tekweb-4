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
            'start_time' => 'required|date_format:H:i',
            'end_time' => 'required|date_format:H:i',
            'participants' => 'required|integer|min:1',
            'notes' => 'nullable|string|max:1000',
        ]);

        if ($validated['start_date'] === $validated['end_date'] && $validated['end_time'] <= $validated['start_time']) {
            return response()->json([
                'message' => 'Jam selesai harus lebih akhir daripada jam mulai.',
            ], 422);
        }

        $rooms = Room::whereIn('room_id', $validated['room_ids'])->get();
        $unavailable = $rooms->first(fn (Room $room) => $room->status !== 'available');
        if ($unavailable) {
            return response()->json([
                'message' => "Ruangan {$unavailable->name} sedang tidak tersedia untuk dibooking.",
            ], 422);
        }

        $booking = DB::transaction(function () use ($request, $validated) {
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
                'start_time' => $validated['start_time'],
                'end_time' => $validated['end_time'],
                'participants' => $validated['participants'],
                'notes' => $validated['notes'] ?? null,
                'status' => 'pending',
            ]);

            $booking->rooms()->attach($validated['room_ids']);

            return $booking;
        });

        $booking->load(['user:id,name,email,role', 'rooms.faculty', 'rooms.category']);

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

        $booking->update([
            'status' => $validated['status'],
            'admin_note' => $validated['admin_note'] ?? null,
        ]);

        $booking->load(['user:id,name,email,role', 'rooms.faculty', 'rooms.category']);

        return response()->json([
            'message' => 'Status pengajuan berhasil diperbarui',
            'data' => $booking,
        ]);
    }
}
