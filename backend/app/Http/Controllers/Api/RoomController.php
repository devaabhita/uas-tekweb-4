<?php

namespace App\Http\Controllers\Api;

use App\Enums\RoomStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\RoomResource;
use App\Models\Room;
use App\Models\User;
use App\Services\RoomAvailabilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class RoomController extends Controller
{
    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
    ) {}

    // GET /api/rooms (publik)
    // Mendukung ?search=...&faculty_id=...&category_id=...&availability_date=...&per_page=...&page=...
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Room::with(['faculty', 'category'])
            ->when($request->filled('search'), function ($q) use ($request) {
                $search = $request->string('search')->trim();

                // Bungkus OR dalam closure agar tidak merusak kondisi filter lain
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%")
                        ->orWhere('facilities', 'like', "%{$search}%");
                });
            })
            ->when($request->filled('faculty_id'), function ($q) use ($request) {
                $q->where('faculty_id', $request->integer('faculty_id'));
            })
            ->when($request->filled('category_id'), function ($q) use ($request) {
                $q->where('category_id', $request->integer('category_id'));
            })
            ->when($request->filled('floor'), function ($q) use ($request) {
                $q->where('floor', $request->integer('floor'));
            })
            ->when($request->filled('status'), function ($q) use ($request) {
                $q->where('status', $request->string('status'));
            });

        $perPage = min(max($request->integer('per_page', 100), 1), 1000);
        $rooms = $query->orderBy('room_id')->paginate($perPage);

        $date = $this->resolveAvailabilityDate($request);
        $this->availabilityService->attachAvailabilityToRooms($rooms->getCollection(), $date);

        return RoomResource::collection($rooms);
    }

    // GET /api/rooms/{room} (publik, mendukung room_id maupun slug)
    public function show(Request $request, Room $room): RoomResource
    {
        $room->load(['faculty', 'category']);
        $date = $this->resolveAvailabilityDate($request);
        $this->availabilityService->attachAvailabilityToRooms(collect([$room]), $date);

        return new RoomResource($room);
    }

    private function resolveAvailabilityDate(Request $request): string
    {
        $candidate = (string) $request->query('availability_date', '');
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $candidate)) {
            return $candidate;
        }

        return now()->toDateString();
    }

    // POST /api/rooms (butuh token: admin_fakultas atau rektorat)
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isAdmin(), 403, 'Hanya admin yang boleh mengelola ruangan.');
        $validated = $this->validateRoom($request, $user);

        // Jika bukan rektorat, paksa faculty_id mengikuti akun admin_fakultas
        if (! $user->isRektorat()) {
            abort_unless(
                $user->faculty_id !== null,
                403,
                'Akun admin fakultas belum terhubung ke fakultas.'
            );
            $validated['faculty_id'] = $user->faculty_id;
        }

        $validated['slug'] = $this->generateUniqueSlug($validated['name']);
        $validated['layout_type'] ??= 'klasikal';
        $validated['status'] ??= RoomStatus::Available->value;

        if ($request->hasFile('img')) {
            // Tersimpan di storage/app/public/rooms/
            $validated['img'] = $request->file('img')->store('rooms', 'public');
        }

        $room = Room::create($validated)->load(['faculty', 'category']);

        return response()->json([
            'message' => 'Ruangan berhasil ditambahkan',
            'data' => new RoomResource($room),
        ], 201);
    }

    // PUT/PATCH /api/rooms/{room} (atau POST dengan _method=PUT saat upload file)
    public function update(Request $request, Room $room): JsonResponse
    {
        $this->authorizeRoomAccess($request, $room);

        $user = $request->user();
        $validated = $this->validateRoom($request, $user, isUpdate: true);

        // Admin fakultas tidak boleh memindahkan ruangan ke fakultas lain
        if (! $user->isRektorat()) {
            $validated['faculty_id'] = $user->faculty_id;
        }

        if (isset($validated['name']) && $validated['name'] !== $room->name) {
            $validated['slug'] = $this->generateUniqueSlug($validated['name'], $room->room_id);
        }

        if ($request->hasFile('img')) {
            if ($room->img) {
                Storage::disk('public')->delete($room->img);
            }
            $validated['img'] = $request->file('img')->store('rooms', 'public');
        }

        $room->update($validated);
        $room->load(['faculty', 'category']);

        return response()->json([
            'message' => 'Ruangan berhasil diperbarui',
            'data' => new RoomResource($room),
        ]);
    }

    // DELETE /api/rooms/{room}
    public function destroy(Request $request, Room $room): JsonResponse
    {
        $this->authorizeRoomAccess($request, $room);

        if ($room->img) {
            Storage::disk('public')->delete($room->img);
        }

        $room->delete();

        return response()->json([
            'message' => 'Ruangan berhasil dihapus',
        ]);
    }

    // Tolak dengan 403 jika bukan admin, atau admin_fakultas mencoba ubah/hapus ruangan fakultas lain
    private function authorizeRoomAccess(Request $request, Room $room): void
    {
        $user = $request->user();

        abort_unless($user->isAdmin(), 403, 'Hanya admin yang boleh mengelola ruangan.');

        if ($user->isRektorat()) {
            return;
        }

        abort_unless(
            (int) $room->faculty_id === (int) $user->faculty_id,
            403,
            'Anda tidak memiliki akses untuk mengelola ruangan fakultas lain.'
        );
    }

    private function validateRoom(Request $request, User $user, bool $isUpdate = false): array
    {
        $required = $isUpdate ? 'sometimes|required' : 'required';

        $facultyRule = $user->isRektorat()
            ? "{$required}|integer|exists:faculties,faculty_id"
            : 'nullable|integer|exists:faculties,faculty_id';

        return $request->validate([
            'faculty_id' => $facultyRule,
            'category_id' => "{$required}|integer|exists:categories,category_id",
            'name' => "{$required}|string|max:150",
            'description' => 'nullable|string',
            'capacity' => "{$required}|integer|min:0",
            'floor' => "{$required}|integer",
            'layout_type' => 'nullable|string|max:50',
            'facilities' => 'nullable|string',
            'status' => ['nullable', Rule::enum(RoomStatus::class)],
            'img' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);
    }

    // Buat slug unik agar tidak bentrok dengan constraint unique di database
    private function generateUniqueSlug(string $name, ?int $ignoreRoomId = null): string
    {
        $baseSlug = Str::slug($name);
        $slug = $baseSlug;
        $counter = 2;

        while (
            Room::where('slug', $slug)
                ->when($ignoreRoomId, fn ($q) => $q->where('room_id', '!=', $ignoreRoomId))
                ->exists()
        ) {
            $slug = "{$baseSlug}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}