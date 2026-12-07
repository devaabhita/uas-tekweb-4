<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Room;
use App\Services\RoomAiService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class AiController extends Controller
{
    public function __construct(
        private readonly RoomAiService $aiService,
    ) {}

    /**
     * POST /api/ai/recommend-alternatives (publik)
     * Mengambil ruangan berstatus 'available' dari DB lalu meminta rekomendasi pengganti.
     */
    public function recommendAlternatives(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'room_id' => 'required|integer|exists:rooms,room_id',
            'focus' => 'nullable|string|in:capacity,facilities,floor,balanced',
        ]);

        $focus = $validated['focus'] ?? 'balanced';
        $targetRoom = Room::with(['faculty', 'category'])->findOrFail($validated['room_id']);

        $availableRooms = Room::with(['faculty', 'category'])
            ->where('status', 'available')
            ->where('room_id', '!=', $targetRoom->room_id)
            ->orderBy('room_id')
            ->get();

        if ($availableRooms->isEmpty()) {
            return response()->json(['alternatives' => []]);
        }

        try {
            $result = $this->aiService->recommendAlternatives($targetRoom, $availableRooms, $focus);
        } catch (Throwable $e) {
            Log::warning('AI recommendation request failed', [
                'room_id' => $targetRoom->room_id,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Gagal memperoleh rekomendasi dari layanan AI.',
            ], 502);
        }

        return response()->json([
            'provider' => $result['provider'],
            'focus' => $focus,
            'alternatives' => $result['alternatives'],
        ]);
    }

    /**
     * POST /api/ai/chat (publik)
     * Chatbot AI untuk mencari ruangan berdasarkan kriteria yang diketik user.
     */
    public function chat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => 'required|string|min:2|max:1000',
            'history' => 'nullable|array|max:10',
            'history.*.role' => 'required_with:history|string|in:user,assistant',
            'history.*.content' => 'required_with:history|string|max:1000',
            'date' => 'nullable|date',
            'start_time' => ['nullable', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'],
            'end_time' => ['nullable', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'],
        ]);

        $result = $this->aiService->chat(
            $validated['message'],
            $validated['history'] ?? [],
            $validated['date'] ?? null,
            $validated['start_time'] ?? null,
            $validated['end_time'] ?? null,
        );

        return response()->json($result);
    }
}
