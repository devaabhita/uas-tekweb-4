<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Room;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class AiController extends Controller
{
    private const FOCUS_INSTRUCTIONS = [
        'capacity' => 'Utamakan ruangan dengan kapasitas yang paling mendekati atau mencukupi kapasitas ruangan asal.',
        'facilities' => 'Utamakan ruangan dengan fasilitas yang paling mirip atau lengkap dibanding ruangan asal.',
        'floor' => 'Utamakan ruangan yang berada di lantai yang sama atau paling dekat dengan lantai ruangan asal.',
        'balanced' => 'Seimbangkan kecocokan kategori, kapasitas, lantai, gedung/fakultas, dan fasilitas.',
    ];

    /**
     * POST /api/ai/recommend-alternatives (publik)
     * Mengambil ruangan berstatus 'available' dari DB lalu meminta rekomendasi ke Gemini/Groq API.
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

        $provider = $this->resolveProvider();
        if (! $provider) {
            return response()->json([
                'provider' => 'local',
                'focus' => $focus,
                'alternatives' => $this->recommendLocally($targetRoom, $availableRooms, $focus),
            ]);
        }

        $prompt = $this->buildPrompt($targetRoom, $availableRooms, $focus);

        try {
            $rawText = $provider === 'gemini'
                ? $this->callGemini($prompt)
                : $this->callGroq($prompt);
        } catch (Throwable $e) {
            Log::warning('AI recommendation request failed', [
                'provider' => $provider,
                'room_id' => $targetRoom->room_id,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Gagal memperoleh rekomendasi dari layanan AI.',
            ], 502);
        }

        $alternatives = $this->mapAlternatives($rawText, $availableRooms);

        return response()->json([
            'provider' => $provider,
            'focus' => $focus,
            'alternatives' => $alternatives,
        ]);
    }

    private function resolveProvider(): ?string
    {
        $preferred = strtolower((string) config('services.ai.provider'));
        $geminiKey = config('services.gemini.api_key');
        $groqKey = config('services.groq.api_key');

        if ($preferred === 'gemini') {
            return filled($geminiKey) ? 'gemini' : null;
        }

        if ($preferred === 'groq') {
            return filled($groqKey) ? 'groq' : null;
        }

        if (filled($geminiKey)) {
            return 'gemini';
        }

        if (filled($groqKey)) {
            return 'groq';
        }

        return null;
    }

    private function buildPrompt(Room $targetRoom, Collection $availableRooms, string $focus): string
    {
        $targetData = $this->summarizeRoom($targetRoom);
        $candidates = $availableRooms->map(fn (Room $room) => $this->summarizeRoom($room))->values()->all();
        $focusInstruction = self::FOCUS_INSTRUCTIONS[$focus] ?? self::FOCUS_INSTRUCTIONS['balanced'];

        return sprintf(
            "Anda adalah asisten rekomendasi ruangan kampus.\n".
            "Ruangan yang diminta user sedang tidak tersedia (unavailable):\n%s\n\n".
            "Fokus pencarian: %s\nInstruksi fokus: %s\n\n".
            "Daftar ruangan yang tersedia (status = available):\n%s\n\n".
            "Tugas:\n".
            "- Pilih maksimal 3 ruangan terbaik HANYA dari daftar ruangan yang tersedia di atas.\n".
            "- Jangan mengarang room_id baru di luar daftar.\n".
            "- Balas HANYA dalam format JSON valid tanpa markdown dengan struktur:\n".
            '{"alternatives":[{"room_id":1,"reason":"Alasan singkat dalam bahasa Indonesia (1-2 kalimat)"}]}',
            json_encode($targetData, JSON_UNESCAPED_UNICODE),
            $focus,
            $focusInstruction,
            json_encode($candidates, JSON_UNESCAPED_UNICODE)
        );
    }

    private function summarizeRoom(Room $room): array
    {
        return [
            'room_id' => $room->room_id,
            'name' => $room->name,
            'category' => $room->category?->category,
            'faculty' => $room->faculty?->name,
            'building' => $room->faculty?->building,
            'capacity' => $room->capacity,
            'floor' => $room->floor,
            'layout_type' => $room->layout_type,
            'facilities' => $room->facilities,
        ];
    }

    /**
     * @throws RequestException
     */
    private function callGemini(string $prompt): string
    {
        $apiKey = (string) config('services.gemini.api_key');
        $model = (string) config('services.gemini.model', 'gemini-2.5-flash');
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";

        $response = Http::timeout(20)
            ->acceptJson()
            ->post($url, [
                'contents' => [
                    [
                        'parts' => [
                            ['text' => $prompt],
                        ],
                    ],
                ],
                'generationConfig' => [
                    'temperature' => 0.3,
                    'responseMimeType' => 'application/json',
                ],
            ])
            ->throw();

        return (string) $response->json('candidates.0.content.parts.0.text', '');
    }

    /**
     * @throws RequestException
     */
    private function callGroq(string $prompt): string
    {
        $apiKey = (string) config('services.groq.api_key');
        $model = (string) config('services.groq.model', 'llama-3.3-70b-versatile');

        $response = Http::withToken($apiKey)
            ->timeout(20)
            ->acceptJson()
            ->post('https://api.groq.com/openai/v1/chat/completions', [
                'model' => $model,
                'temperature' => 0.3,
                'response_format' => ['type' => 'json_object'],
                'messages' => [
                    [
                        'role' => 'system',
                        'content' => 'Kamu adalah asisten rekomendasi ruangan kampus. Selalu balas dengan JSON valid saja.',
                    ],
                    [
                        'role' => 'user',
                        'content' => $prompt,
                    ],
                ],
            ])
            ->throw();

        return (string) $response->json('choices.0.message.content', '');
    }

    private function mapAlternatives(string $rawText, Collection $availableRooms): array
    {
        $cleaned = trim($rawText);
        if (str_starts_with($cleaned, '```')) {
            $cleaned = preg_replace('/^```(?:json)?\s*|\s*```$/i', '', $cleaned) ?? $cleaned;
        }

        $decoded = json_decode($cleaned, true);
        if (! is_array($decoded)) {
            return [];
        }

        $items = $decoded['alternatives'] ?? $decoded['data'] ?? (array_is_list($decoded) ? $decoded : []);
        if (! is_array($items)) {
            return [];
        }

        $roomsById = $availableRooms->keyBy('room_id');
        $seen = [];
        $results = [];

        foreach ($items as $item) {
            if (! is_array($item) || ! isset($item['room_id'])) {
                continue;
            }

            $roomId = (int) $item['room_id'];
            if (isset($seen[$roomId]) || ! $roomsById->has($roomId)) {
                continue;
            }

            $seen[$roomId] = true;
            /** @var Room $room */
            $room = $roomsById->get($roomId);

            $results[] = [
                'room_id' => $room->room_id,
                'name' => $room->name,
                'slug' => $room->slug,
                'description' => $room->description,
                'capacity' => $room->capacity,
                'floor' => $room->floor,
                'layout_type' => $room->layout_type,
                'facilities' => $room->facilities,
                'status' => $room->status,
                'faculty' => $room->faculty,
                'category' => $room->category,
                'reason' => is_string($item['reason'] ?? null) ? trim($item['reason']) : null,
            ];

            if (count($results) >= 3) {
                break;
            }
        }

        return $results;
    }

    /**
     * Fallback rekomendasi lokal berdasarkan 1 kriteria prioritas saat API key Gemini/Groq belum diisi.
     */
    private function recommendLocally(Room $targetRoom, Collection $availableRooms, string $focus): array
    {
        $targetFacilities = $this->parseFacilities($targetRoom->facilities);

        $scored = $availableRooms->map(function (Room $candidate) use ($targetRoom, $targetFacilities, $focus) {
            $candidateFacilities = $this->parseFacilities($candidate->facilities);
            $sharedFacilities = array_values(array_intersect($targetFacilities, $candidateFacilities));

            $sameCategory = $candidate->category_id === $targetRoom->category_id ? 1 : 0;
            $sameFaculty = $candidate->faculty_id === $targetRoom->faculty_id ? 1 : 0;
            $capacityDiff = abs($candidate->capacity - $targetRoom->capacity);
            $enoughCapacity = $candidate->capacity >= $targetRoom->capacity ? 1 : 0;
            $floorDiff = abs($candidate->floor - $targetRoom->floor);
            $facilityMatches = count($sharedFacilities);

            $score = match ($focus) {
                'capacity' => ($enoughCapacity * 1000) - ($capacityDiff * 10) + ($sameCategory * 50) + ($sameFaculty * 10),
                'facilities' => ($facilityMatches * 1000) + (count($candidateFacilities) * 20) + ($sameCategory * 50) - $capacityDiff,
                'floor' => (-$floorDiff * 1000) + ($sameFaculty * 200) + ($sameCategory * 50) - $capacityDiff,
                default => ($sameCategory * 300) + ($enoughCapacity * 200) + ($facilityMatches * 100) + ($sameFaculty * 80) - ($capacityDiff * 2) - ($floorDiff * 40),
            };

            return [
                'room' => $candidate,
                'score' => $score,
                'reason' => $this->buildLocalReason($targetRoom, $candidate, $focus, $sharedFacilities, $floorDiff),
            ];
        })
            ->sort(function (array $a, array $b) {
                if ($a['score'] === $b['score']) {
                    return $a['room']->room_id <=> $b['room']->room_id;
                }

                return $b['score'] <=> $a['score'];
            })
            ->take(3)
            ->values();

        return $scored->map(function (array $entry) {
            /** @var Room $room */
            $room = $entry['room'];

            return [
                'room_id' => $room->room_id,
                'name' => $room->name,
                'slug' => $room->slug,
                'description' => $room->description,
                'capacity' => $room->capacity,
                'floor' => $room->floor,
                'layout_type' => $room->layout_type,
                'facilities' => $room->facilities,
                'status' => $room->status,
                'faculty' => $room->faculty,
                'category' => $room->category,
                'reason' => $entry['reason'],
            ];
        })->all();
    }

    private function parseFacilities(?string $facilities): array
    {
        if (! $facilities) {
            return [];
        }

        return array_values(array_filter(array_map(
            static fn (string $item) => mb_strtolower(trim($item)),
            explode(',', $facilities)
        )));
    }

    private function buildLocalReason(
        Room $targetRoom,
        Room $candidate,
        string $focus,
        array $sharedFacilities,
        int $floorDiff
    ): string {
        $building = $candidate->faculty?->building ?? 'gedung fakultas';
        $categoryName = $candidate->category?->category ?? 'ruangan';

        return match ($focus) {
            'capacity' => "Kapasitas {$candidate->capacity} orang paling sesuai untuk menggantikan {$targetRoom->name} ({$targetRoom->capacity} orang) dan saat ini tersedia.",
            'facilities' => count($sharedFacilities) > 0
                ? 'Memiliki fasilitas yang cocok (' . implode(', ', $sharedFacilities) . ') dan berstatus tersedia.'
                : "Menyediakan fasilitas {$candidate->facilities} dan berstatus tersedia.",
            'floor' => $floorDiff === 0
                ? "Berada di lantai yang sama (Lt. {$candidate->floor}) di {$building} dan sedang tersedia."
                : "Berada di lantai terdekat (Lt. {$candidate->floor}, selisih {$floorDiff} lantai) di {$building}.",
            default => "Alternatif {$categoryName} yang seimbang dengan kapasitas {$candidate->capacity} orang di Lt. {$candidate->floor} ({$building}).",
        };
    }
}
