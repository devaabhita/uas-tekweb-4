<?php

namespace App\Http\Controllers\Api;

use App\Enums\RoomStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\AiChatRequest;
use App\Models\Room;
use App\Services\RoomAiService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\StreamedResponse;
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
            ->where('status', RoomStatus::Available)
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
    public function chat(AiChatRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $result = $this->aiService->chat(
            $validated['message'],
            $validated['history'] ?? [],
            $validated['date'] ?? null,
            $validated['start_time'] ?? null,
            $validated['end_time'] ?? null,
        );

        return response()->json($result);
    }

    /**
     * POST /api/ai/chat-stream (publik)
     * Streaming Server-Sent Events (SSE) agar respons chatbot tampil secara real-time.
     */
    public function chatStream(AiChatRequest $request): StreamedResponse
    {
        $validated = $request->validated();

        return response()->stream(function () use ($validated): void {
            $emit = function (string $event, array $payload): void {
                echo "event: {$event}\n";
                echo 'data: ' . json_encode($payload, JSON_UNESCAPED_UNICODE) . "\n\n";

                if (ob_get_level() > 0) {
                    @ob_flush();
                }
                @flush();
            };

            $emit('start', ['status' => 'streaming']);

            try {
                $result = $this->aiService->streamChat(
                    $validated['message'],
                    $validated['history'] ?? [],
                    $validated['date'] ?? null,
                    $validated['start_time'] ?? null,
                    $validated['end_time'] ?? null,
                    function (string $text) use ($emit): void {
                        $emit('delta', ['text' => $text]);
                    },
                );

                if (! connection_aborted()) {
                    $emit('meta', [
                        'provider' => $result['provider'],
                        'reply' => $result['reply'],
                        'criteria' => $result['criteria'] ?? [],
                        'recommendations' => $result['recommendations'] ?? [],
                    ]);
                    $emit('done', ['finished' => true]);
                }
            } catch (Throwable $e) {
                Log::warning('AI SSE stream error', ['error' => $e->getMessage()]);

                if (! connection_aborted()) {
                    $emit('error', [
                        'message' => 'Gagal memperoleh respons penuh dari layanan AI.',
                    ]);
                }
            }
        }, 200, [
            'Content-Type' => 'text/event-stream; charset=utf-8',
            'Cache-Control' => 'no-cache, no-transform',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }
}
