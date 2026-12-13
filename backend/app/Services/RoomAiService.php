<?php

namespace App\Services;

use App\Enums\RoomStatus;
use App\Http\Resources\RoomResource;
use App\Models\Room;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Throwable;

class RoomAiService
{
    private const FOCUS_INSTRUCTIONS = [
        'capacity' => 'Utamakan ruangan dengan kapasitas yang paling mendekati atau mencukupi kapasitas ruangan asal.',
        'facilities' => 'Utamakan ruangan dengan fasilitas yang paling mirip atau lengkap dibanding ruangan asal.',
        'floor' => 'Utamakan ruangan yang berada di lantai yang sama atau paling dekat dengan lantai ruangan asal.',
        'balanced' => 'Seimbangkan kecocokan kategori, kapasitas, lantai, gedung/fakultas, dan fasilitas.',
    ];

    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
        private readonly AiProviderClient $providerClient,
        private readonly RoomCriteriaMatcher $criteriaMatcher,
    ) {}

    public function resolveProvider(): ?string
    {
        return $this->providerClient->resolveProvider();
    }

    /**
     * @throws RequestException
     */
    public function recommendAlternatives(Room $targetRoom, Collection $availableRooms, string $focus): array
    {
        $provider = $this->resolveProvider();
        if (! $provider) {
            $scored = $this->criteriaMatcher->rankAlternativeRooms($targetRoom, $availableRooms, $focus);

            return [
                'provider' => 'local',
                'alternatives' => $scored
                    ->map(fn (array $entry) => $this->formatRoomRecommendation($entry['room'], $entry['reason']))
                    ->all(),
            ];
        }

        $prompt = $this->buildAlternativePrompt($targetRoom, $availableRooms, $focus);
        $rawText = $this->providerClient->requestPrompt(
            $provider,
            'Kamu adalah asisten rekomendasi ruangan kampus. Selalu balas dengan JSON valid saja.',
            $prompt,
        );

        return [
            'provider' => $provider,
            'alternatives' => $this->mapRecommendedRooms($rawText, $availableRooms, 'alternatives', 3),
        ];
    }

    public function chat(
        string $message,
        array $history = [],
        ?string $requestedDate = null,
        ?string $requestedStartTime = null,
        ?string $requestedEndTime = null,
    ): array {
        $context = $this->prepareChatContext(
            $message,
            $history,
            $requestedDate,
            $requestedStartTime,
            $requestedEndTime,
        );

        if ($context['earlyResponse'] !== null) {
            return $context['earlyResponse'];
        }

        $provider = $this->resolveProvider();
        if ($provider) {
            try {
                return $this->chatWithProvider(
                    $provider,
                    $message,
                    $history,
                    $context['availableRooms'],
                    $context['targetDate'],
                    $context['parsed'],
                );
            } catch (Throwable $e) {
                Log::warning('AI chatbot request failed, falling back to local engine', [
                    'provider' => $provider,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return $this->chatLocally($message, $context['availableRooms'], $context['targetDate'], $context['parsed']);
    }

    /**
     * Versi streaming SSE untuk chatbot AI: mengirim potongan teks secara real-time
     * melalui callback $onDelta, lalu mengembalikan payload metadata & rekomendasi final.
     */
    public function streamChat(
        string $message,
        array $history,
        ?string $requestedDate,
        ?string $requestedStartTime,
        ?string $requestedEndTime,
        callable $onDelta,
    ): array {
        $context = $this->prepareChatContext(
            $message,
            $history,
            $requestedDate,
            $requestedStartTime,
            $requestedEndTime,
        );

        if ($context['earlyResponse'] !== null) {
            $this->emitChunkedText($context['earlyResponse']['reply'], $onDelta);

            return $context['earlyResponse'];
        }

        $provider = $this->resolveProvider();
        $emittedDelta = false;

        if ($provider) {
            try {
                $systemPrompt = $this->buildChatSystemPrompt($context['availableRooms'], $context['targetDate']);
                $messages = $this->buildChatMessages($message, $history);

                $rawText = $this->providerClient->streamChat(
                    $provider,
                    $systemPrompt,
                    $messages,
                    function (string $delta) use ($onDelta, &$emittedDelta): void {
                        if ($delta === '') {
                            return;
                        }
                        $emittedDelta = true;
                        $onDelta($delta);
                    },
                );

                $result = $this->finalizeProviderChatResponse(
                    $provider,
                    $rawText,
                    $message,
                    $context['availableRooms'],
                    $context['targetDate'],
                    $context['parsed'],
                );

                if ($result !== null) {
                    if (! $emittedDelta && ! connection_aborted()) {
                        $this->emitChunkedText($result['reply'], $onDelta);
                    }

                    return $result;
                }
            } catch (Throwable $e) {
                Log::warning('AI chatbot SSE stream failed', [
                    'provider' => $provider,
                    'emitted_delta' => $emittedDelta,
                    'error' => $e->getMessage(),
                ]);

                if ($emittedDelta) {
                    throw $e;
                }
            }
        }

        $fallback = $this->chatLocally($message, $context['availableRooms'], $context['targetDate'], $context['parsed']);
        $this->emitChunkedText($fallback['reply'], $onDelta);

        return $fallback;
    }

    /**
     * @return array{
     *   earlyResponse: ?array,
     *   availableRooms?: Collection,
     *   targetDate?: string,
     *   parsed?: array
     * }
     */
    private function prepareChatContext(
        string $message,
        array $history,
        ?string $requestedDate,
        ?string $requestedStartTime,
        ?string $requestedEndTime,
    ): array {
        $availableRooms = Room::with(['faculty', 'category'])
            ->where('status', RoomStatus::Available)
            ->orderBy('room_id')
            ->get();

        if ($availableRooms->isEmpty()) {
            return [
                'earlyResponse' => [
                    'provider' => 'local',
                    'reply' => 'Saat ini belum ada ruangan yang berstatus tersedia di sistem.',
                    'criteria' => [],
                    'recommendations' => [],
                ],
            ];
        }

        $parsed = $this->criteriaMatcher->extractCriteria(
            $message,
            $history,
            $requestedDate,
            $requestedStartTime,
            $requestedEndTime,
        );
        $targetDate = $parsed['date'] ?? now()->toDateString();

        $this->availabilityService->attachAvailabilityToRooms($availableRooms, $targetDate);

        if ($this->criteriaMatcher->isGreetingOnly($message, $parsed)) {
            return [
                'earlyResponse' => [
                    'provider' => 'local',
                    'reply' => 'Halo! Saya asisten pencari ruangan Undiksha. Ketik kriteria ruangan yang Anda butuhkan — misalnya jumlah peserta, fasilitas (AC, proyektor, Wi-Fi, komputer), fakultas, lantai, atau tanggal & jam pemakaian.',
                    'criteria' => $parsed,
                    'recommendations' => [],
                ],
            ];
        }

        return [
            'earlyResponse' => null,
            'availableRooms' => $availableRooms,
            'targetDate' => $targetDate,
            'parsed' => $parsed,
        ];
    }

    /**
     * @throws RequestException
     */
    private function chatWithProvider(
        string $provider,
        string $message,
        array $history,
        Collection $availableRooms,
        string $targetDate,
        array $parsedCriteria,
    ): array {
        $systemPrompt = $this->buildChatSystemPrompt($availableRooms, $targetDate);
        $messages = $this->buildChatMessages($message, $history);

        $rawText = $this->providerClient->requestChat($provider, $systemPrompt, $messages);
        $result = $this->finalizeProviderChatResponse(
            $provider,
            $rawText,
            $message,
            $availableRooms,
            $targetDate,
            $parsedCriteria,
        );

        return $result ?? $this->chatLocally($message, $availableRooms, $targetDate, $parsedCriteria);
    }

    /**
     * @return array<int, array{role: string, content: string}>
     */
    private function buildChatMessages(string $message, array $history): array
    {
        $messages = [];

        foreach (array_slice($history, -6) as $turn) {
            $messages[] = [
                'role' => $turn['role'],
                'content' => $turn['content'],
            ];
        }
        $messages[] = ['role' => 'user', 'content' => $message];

        return $messages;
    }

    private function finalizeProviderChatResponse(
        string $provider,
        string $rawText,
        string $message,
        Collection $availableRooms,
        string $targetDate,
        array $parsedCriteria,
    ): ?array {
        $decoded = $this->providerClient->decodeJsonPayload($rawText);
        if (! is_array($decoded)) {
            return null;
        }

        $recommendations = $this->mapRecommendedRooms($rawText, $availableRooms, 'recommendations', 5);
        $reply = is_string($decoded['reply'] ?? null) && trim($decoded['reply']) !== ''
            ? trim($decoded['reply'])
            : ($recommendations !== []
                ? 'Berikut rekomendasi ruangan yang paling sesuai dengan kriteria Anda:'
                : 'Belum ditemukan ruangan yang cocok dengan kriteria tersebut. Coba ubah kapasitas, fakultas, atau fasilitas yang dicari.');

        return [
            'provider' => $provider,
            'reply' => $reply,
            'criteria' => $parsedCriteria,
            'recommendations' => $recommendations,
        ];
    }

    private function emitChunkedText(string $text, callable $onDelta): void
    {
        $tokens = preg_split('/(\s+)/u', $text, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY);
        if (! is_array($tokens) || $tokens === []) {
            return;
        }

        $buffer = '';
        $count = 0;

        foreach ($tokens as $token) {
            if (connection_aborted()) {
                break;
            }

            $buffer .= $token;
            $count++;

            if ($count >= 4) {
                $onDelta($buffer);
                $buffer = '';
                $count = 0;

                if (! app()->runningUnitTests()) {
                    usleep(18000);
                }
            }
        }

        if ($buffer !== '' && ! connection_aborted()) {
            $onDelta($buffer);
        }
    }

    private function chatLocally(
        string $message,
        Collection $availableRooms,
        string $targetDate,
        array $criteria,
    ): array {
        $hasTimeWindow = ! empty($criteria['start_time']) && ! empty($criteria['end_time']);
        $scored = $this->criteriaMatcher->rankRoomsForCriteria($availableRooms, $criteria, $message);

        if ($scored->isEmpty()) {
            $reply = $hasTimeWindow
                ? "Maaf, tidak ditemukan ruangan yang sesuai kriteria dan kosong pada {$targetDate} pukul {$criteria['start_time']}–{$criteria['end_time']}. Coba longgarkan kapasitas, fakultas, atau pilih jam lain."
                : 'Belum ada ruangan yang cocok dengan semua kriteria tersebut. Coba ubah jumlah kapasitas, lantai, fakultas, atau kata kunci fasilitasnya.';

            return [
                'provider' => 'local',
                'reply' => $reply,
                'criteria' => $criteria,
                'recommendations' => [],
            ];
        }

        $recommendations = $scored
            ->map(fn (array $entry) => $this->formatRoomRecommendation($entry['room'], $entry['reason']))
            ->all();

        $summaryParts = $this->criteriaMatcher->summarizeCriteriaLabels($criteria, $targetDate);
        $criteriaSuffix = $summaryParts !== []
            ? ' berdasarkan kriteria: ' . implode(', ', $summaryParts)
            : '';

        $count = count($recommendations);
        $reply = "Saya menemukan {$count} ruangan tersedia{$criteriaSuffix}. Anda dapat langsung melihat detail jadwal atau memilih ruangan di bawah ini:";

        return [
            'provider' => 'local',
            'reply' => $reply,
            'criteria' => $criteria,
            'recommendations' => $recommendations,
        ];
    }

    private function buildChatSystemPrompt(Collection $availableRooms, string $targetDate): string
    {
        $catalog = $availableRooms->map(function (Room $room) {
            $availability = $room->getAttribute('availability');

            return [
                'room_id' => $room->room_id,
                'name' => $room->name,
                'category' => $room->category?->category,
                'faculty_code' => $room->faculty?->code,
                'faculty' => $room->faculty?->name,
                'building' => $room->faculty?->building,
                'capacity' => $room->capacity,
                'floor' => $room->floor,
                'layout_type' => $room->layout_type,
                'facilities' => $room->facilities,
                'booked_slots_on_date' => $availability['booked_slots'] ?? [],
                'available_windows_on_date' => $availability['available_windows'] ?? [],
            ];
        })->values()->all();

        return sprintf(
            "Anda adalah chatbot asisten pencarian ruangan kampus Universitas Pendidikan Ganesha (Undiksha).\n".
            "Tanggal referensi pengecekan jadwal: %s (jam operasional sesi A–P: 07:30-23:20 WITA).\n".
            "Daftar ruangan yang tersedia (status = available):\n%s\n\n".
            "Aturan:\n".
            "- Analisis kriteria ruangan yang diketik user (kapasitas, fasilitas, fakultas/gedung, kategori, lantai, tata letak, dan waktu/tanggal bila disebutkan).\n".
            "- Pilih maksimal 5 ruangan terbaik HANYA dari daftar di atas; utamakan ruangan yang tidak bentrok dengan booked_slots_on_date bila user menyebut jam.\n".
            "- Jangan pernah mengarang room_id baru di luar daftar.\n".
            "- Jika user hanya menyapa tanpa kriteria atau tidak ada ruangan yang cocok, isi recommendations dengan array kosong [] dan jawab dengan ramah serta saran kriteria.\n".
            "- Balas HANYA dalam format JSON valid tanpa markdown dengan struktur:\n".
            '{"reply":"Jawaban ringkas dan ramah dalam bahasa Indonesia","recommendations":[{"room_id":1,"reason":"Alasan kecocokan singkat (1-2 kalimat)"}]}',
            $targetDate,
            json_encode($catalog, JSON_UNESCAPED_UNICODE)
        );
    }

    private function buildAlternativePrompt(Room $targetRoom, Collection $availableRooms, string $focus): string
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

    private function mapRecommendedRooms(string $rawText, Collection $availableRooms, string $key, int $limit): array
    {
        $decoded = $this->providerClient->decodeJsonPayload($rawText);
        if (! is_array($decoded)) {
            return [];
        }

        $items = $decoded[$key] ?? $decoded['alternatives'] ?? $decoded['recommendations'] ?? $decoded['data'] ?? (array_is_list($decoded) ? $decoded : []);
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
            $reason = is_string($item['reason'] ?? null) ? trim($item['reason']) : null;

            $results[] = $this->formatRoomRecommendation($room, $reason);

            if (count($results) >= $limit) {
                break;
            }
        }

        return $results;
    }

    private function formatRoomRecommendation(Room $room, ?string $reason): array
    {
        $data = (new RoomResource($room))->resolve(request());
        $data['reason'] = $reason;

        return $data;
    }
}
