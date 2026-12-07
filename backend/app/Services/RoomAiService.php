<?php

namespace App\Services;

use App\Http\Resources\RoomResource;
use App\Models\Room;
use Carbon\Carbon;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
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

    private const FACULTY_ALIASES = [
        'FIP' => ['fip', 'ilmu pendidikan', 'pendidikan'],
        'FBS' => ['fbs', 'bahasa dan seni', 'bahasa', 'seni'],
        'FMIPA' => ['fmipa', 'mipa', 'matematika', 'ipa'],
        'FTK' => ['ftk', 'teknik dan kejuruan', 'teknik', 'kejuruan', 'informatika'],
        'FOK' => ['fok', 'olahraga dan kesehatan', 'olahraga', 'kesehatan'],
        'FE' => ['fe', 'ekonomi', 'bisnis'],
        'FHIS' => ['fhis', 'hukum dan ilmu sosial', 'hukum', 'ilmu sosial', 'sosial'],
        'FK' => ['fk', 'kedokteran', 'medis'],
    ];

    private const CATEGORY_KEYWORDS = [
        'laboratorium' => ['lab', 'laboratorium', 'komputer', 'praktikum'],
        'ruang kelas' => ['kelas', 'ruang kelas', 'kuliah', 'klasikal'],
        'ruang rapat' => ['rapat', 'meeting', 'diskusi', 'sidang'],
        'aula' => ['aula', 'auditorium', 'gedung serbaguna', 'seminar besar', 'pentas', 'wisuda'],
    ];

    private const LAYOUT_KEYWORDS = [
        'klasikal' => ['klasikal', 'kelas biasa'],
        'teater' => ['teater', 'theater', 'auditorium'],
        'bentuk-u' => ['bentuk u', 'bentuk-u', 'u-shape', 'u shape'],
        'diskusi' => ['diskusi', 'meja diskusi', 'rapat', 'bundar'],
        'praktikum' => ['praktikum', 'lab', 'komputer'],
    ];

    private const FACILITY_KEYWORDS = [
        'proyektor' => ['proyektor', 'projector', 'lcd', 'infocus'],
        'ac' => ['ac', 'pendingin', 'ber-ac', 'berac'],
        'wi-fi' => ['wifi', 'wi-fi', 'internet', 'hotspot'],
        'komputer' => ['komputer', 'pc', 'desktop'],
        'sound system' => ['sound system', 'sound', 'audio', 'speaker', 'mikrofon', 'mic'],
        'panggung' => ['panggung', 'stage'],
        'whiteboard' => ['whiteboard', 'papan tulis'],
        'layar presentasi' => ['layar presentasi', 'layar', 'screen'],
    ];

    public function __construct(
        private readonly RoomAvailabilityService $availabilityService,
    ) {}

    public function resolveProvider(): ?string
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

    /**
     * @throws RequestException
     */
    public function recommendAlternatives(Room $targetRoom, Collection $availableRooms, string $focus): array
    {
        $provider = $this->resolveProvider();
        if (! $provider) {
            return [
                'provider' => 'local',
                'alternatives' => $this->recommendAlternativesLocally($targetRoom, $availableRooms, $focus),
            ];
        }

        $prompt = $this->buildAlternativePrompt($targetRoom, $availableRooms, $focus);

        $rawText = $provider === 'gemini'
            ? $this->callGemini($prompt)
            : $this->callGroq('Kamu adalah asisten rekomendasi ruangan kampus. Selalu balas dengan JSON valid saja.', [
                ['role' => 'user', 'content' => $prompt],
            ]);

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
        $availableRooms = Room::with(['faculty', 'category'])
            ->where('status', 'available')
            ->orderBy('room_id')
            ->get();

        if ($availableRooms->isEmpty()) {
            return [
                'provider' => 'local',
                'reply' => 'Saat ini belum ada ruangan yang berstatus tersedia di sistem.',
                'criteria' => [],
                'recommendations' => [],
            ];
        }

        $parsed = $this->extractCriteria($message, $history, $requestedDate, $requestedStartTime, $requestedEndTime);
        $targetDate = $parsed['date'] ?? now()->toDateString();

        $this->availabilityService->attachAvailabilityToRooms($availableRooms, $targetDate);

        if ($this->isGreetingOnly($message, $parsed)) {
            return [
                'provider' => 'local',
                'reply' => 'Halo! Saya asisten pencari ruangan Undiksha. Ketik kriteria ruangan yang Anda butuhkan — misalnya jumlah peserta, fasilitas (AC, proyektor, Wi-Fi, komputer), fakultas, lantai, atau tanggal & jam pemakaian.',
                'criteria' => $parsed,
                'recommendations' => [],
            ];
        }

        $provider = $this->resolveProvider();
        if ($provider) {
            try {
                return $this->chatWithProvider($provider, $message, $history, $availableRooms, $targetDate, $parsed);
            } catch (Throwable $e) {
                Log::warning('AI chatbot request failed, falling back to local engine', [
                    'provider' => $provider,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return $this->chatLocally($message, $availableRooms, $targetDate, $parsed);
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
        $messages = [];

        foreach (array_slice($history, -6) as $turn) {
            $messages[] = [
                'role' => $turn['role'],
                'content' => $turn['content'],
            ];
        }
        $messages[] = ['role' => 'user', 'content' => $message];

        if ($provider === 'gemini') {
            $conversationText = collect($messages)
                ->map(fn (array $m) => ($m['role'] === 'user' ? 'User' : 'Asisten') . ': ' . $m['content'])
                ->implode("\n");
            $rawText = $this->callGemini($systemPrompt . "\n\nPercakapan:\n" . $conversationText);
        } else {
            $rawText = $this->callGroq($systemPrompt, $messages);
        }

        $decoded = $this->decodeJsonPayload($rawText);
        if (! is_array($decoded)) {
            return $this->chatLocally($message, $availableRooms, $targetDate, $parsedCriteria);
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

    private function chatLocally(
        string $message,
        Collection $availableRooms,
        string $targetDate,
        array $criteria,
    ): array {
        $hasTimeWindow = ! empty($criteria['start_time']) && ! empty($criteria['end_time']);
        $scored = $availableRooms->map(function (Room $room) use ($criteria, $hasTimeWindow, $message) {
            return $this->scoreRoomForCriteria($room, $criteria, $hasTimeWindow, $message);
        })->filter(fn (array $entry) => $entry['eligible'] && $entry['score'] > 0)
            ->sort(function (array $a, array $b) {
                if ($a['score'] === $b['score']) {
                    return $a['room']->room_id <=> $b['room']->room_id;
                }

                return $b['score'] <=> $a['score'];
            })
            ->take(5)
            ->values();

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

        $recommendations = $scored->map(function (array $entry) {
            return $this->formatRoomRecommendation($entry['room'], $entry['reason']);
        })->all();

        $summaryParts = $this->summarizeCriteriaLabels($criteria, $targetDate);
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

    private function scoreRoomForCriteria(
        Room $room,
        array $criteria,
        bool $hasTimeWindow,
        string $rawMessage,
    ): array {
        $availability = $room->getAttribute('availability') ?? [];
        $bookedSlots = $availability['booked_slots'] ?? [];

        if ($hasTimeWindow && $this->availabilityService->hasTimeConflict($bookedSlots, $criteria['start_time'], $criteria['end_time'])) {
            return ['room' => $room, 'score' => -1, 'eligible' => false, 'reason' => ''];
        }

        $score = 0;
        $reasons = [];

        if (! empty($criteria['faculty_codes'])) {
            $roomFaculty = strtoupper((string) $room->faculty?->code);
            if (! in_array($roomFaculty, $criteria['faculty_codes'], true)) {
                return ['room' => $room, 'score' => -1, 'eligible' => false, 'reason' => ''];
            }
            $score += 300;
            $reasons[] = "berada di {$room->faculty?->code} ({$room->faculty?->building})";
        }

        if (! empty($criteria['categories'])) {
            $roomCat = mb_strtolower((string) $room->category?->category);
            if (! in_array($roomCat, $criteria['categories'], true)) {
                return ['room' => $room, 'score' => -1, 'eligible' => false, 'reason' => ''];
            }
            $score += 260;
            $reasons[] = "kategori {$room->category?->category}";
        }

        if ($criteria['floor'] !== null) {
            if ((int) $room->floor !== (int) $criteria['floor']) {
                return ['room' => $room, 'score' => -1, 'eligible' => false, 'reason' => ''];
            }
            $score += 180;
            $reasons[] = "berada di lantai {$room->floor}";
        }

        if ($criteria['layout_type'] !== null) {
            if ($room->layout_type !== $criteria['layout_type']) {
                return ['room' => $room, 'score' => -1, 'eligible' => false, 'reason' => ''];
            }
            $score += 160;
            $reasons[] = "tata letak {$room->layout_type}";
        }

        if ($criteria['min_capacity'] !== null) {
            $needed = (int) $criteria['min_capacity'];
            if ($room->capacity < $needed) {
                return ['room' => $room, 'score' => -1, 'eligible' => false, 'reason' => ''];
            }
            $excess = $room->capacity - $needed;
            $score += max(80, 260 - min(180, $excess));
            $reasons[] = "kapasitas {$room->capacity} orang (mencukupi kebutuhan {$needed} orang)";
        }

        if (! empty($criteria['facilities'])) {
            $roomFacilities = mb_strtolower((string) $room->facilities);
            $matchedFacilities = [];
            foreach ($criteria['facilities'] as $fac) {
                $synonyms = self::FACILITY_KEYWORDS[$fac] ?? [$fac];
                foreach ($synonyms as $syn) {
                    if (str_contains($roomFacilities, $syn)) {
                        $matchedFacilities[] = $fac;
                        break;
                    }
                }
            }

            if ($matchedFacilities === []) {
                return ['room' => $room, 'score' => -1, 'eligible' => false, 'reason' => ''];
            }

            $score += count($matchedFacilities) * 140;
            if (count($matchedFacilities) === count($criteria['facilities'])) {
                $score += 100;
            }
            $reasons[] = 'fasilitas lengkap (' . implode(', ', $matchedFacilities) . ')';
        }

        // Jika user mengetik kata kunci bebas tanpa kriteria terstruktur yang cukup, cocokkan ke teks ruangan.
        $searchable = mb_strtolower(implode(' ', array_filter([
            $room->name,
            $room->description,
            $room->facilities,
            $room->category?->category,
            $room->faculty?->code,
            $room->faculty?->name,
            $room->faculty?->building,
        ])));

        $tokens = $this->extractSearchTokens($rawMessage);
        $tokenHits = 0;
        foreach ($tokens as $token) {
            if (str_contains($searchable, $token)) {
                $tokenHits++;
            }
        }
        $score += $tokenHits * 25;

        if ($hasTimeWindow) {
            $score += 80;
            $reasons[] = "kosong pada {$criteria['start_time']}–{$criteria['end_time']}";
        }

        if ($reasons === [] && $tokenHits > 0) {
            $reasons[] = "cocok dengan kata kunci pencarian Anda di {$room->faculty?->building}";
        }

        $reasonText = $reasons !== []
            ? ucfirst(implode(', ', $reasons)) . '.'
            : "Tersedia di {$room->faculty?->building} dengan kapasitas {$room->capacity} orang.";

        return [
            'room' => $room,
            'score' => $score,
            'eligible' => true,
            'reason' => $reasonText,
        ];
    }

    private function extractCriteria(
        string $message,
        array $history,
        ?string $requestedDate,
        ?string $requestedStartTime,
        ?string $requestedEndTime,
    ): array {
        $combinedUserTexts = collect($history)
            ->where('role', 'user')
            ->pluck('content')
            ->push($message)
            ->map(fn ($t) => mb_strtolower((string) $t))
            ->values();

        $currentLower = mb_strtolower($message);

        // Parse kapasitas (ambil dari pesan terbaru, atau riwayat bila pesan terbaru tidak menyebut kapasitas)
        $minCapacity = $this->matchCapacity($currentLower);
        if ($minCapacity === null) {
            foreach ($combinedUserTexts->reverse() as $text) {
                $minCapacity = $this->matchCapacity($text);
                if ($minCapacity !== null) {
                    break;
                }
            }
        }

        $floor = $this->matchFloor($currentLower);
        if ($floor === null) {
            foreach ($combinedUserTexts->reverse() as $text) {
                $floor = $this->matchFloor($text);
                if ($floor !== null) {
                    break;
                }
            }
        }

        $facultyCodes = $this->matchFaculties($currentLower);
        if ($facultyCodes === []) {
            foreach ($combinedUserTexts->reverse() as $text) {
                $facultyCodes = $this->matchFaculties($text);
                if ($facultyCodes !== []) {
                    break;
                }
            }
        }

        $categories = $this->matchKeywordsMap($currentLower, self::CATEGORY_KEYWORDS);
        if ($categories === []) {
            foreach ($combinedUserTexts->reverse() as $text) {
                $categories = $this->matchKeywordsMap($text, self::CATEGORY_KEYWORDS);
                if ($categories !== []) {
                    break;
                }
            }
        }

        $layoutTypes = $this->matchKeywordsMap($currentLower, self::LAYOUT_KEYWORDS);
        $layoutType = $layoutTypes[0] ?? null;
        if ($layoutType === null) {
            foreach ($combinedUserTexts->reverse() as $text) {
                $prevLayouts = $this->matchKeywordsMap($text, self::LAYOUT_KEYWORDS);
                if ($prevLayouts !== []) {
                    $layoutType = $prevLayouts[0];
                    break;
                }
            }
        }

        $facilities = [];
        foreach ($combinedUserTexts as $text) {
            foreach ($this->matchKeywordsMap($text, self::FACILITY_KEYWORDS) as $fac) {
                if (! in_array($fac, $facilities, true)) {
                    $facilities[] = $fac;
                }
            }
        }

        $date = $requestedDate ?: $this->matchDate($currentLower);
        [$startTime, $endTime] = ($requestedStartTime && $requestedEndTime)
            ? [$requestedStartTime, $requestedEndTime]
            : $this->matchTimeRange($currentLower);

        return [
            'min_capacity' => $minCapacity,
            'floor' => $floor,
            'faculty_codes' => $facultyCodes,
            'categories' => $categories,
            'layout_type' => $layoutType,
            'facilities' => $facilities,
            'date' => $date,
            'start_time' => $startTime,
            'end_time' => $endTime,
        ];
    }

    private function matchCapacity(string $text): ?int
    {
        if (preg_match('/(?:kapasitas\s*(?:minimal|min|untuk)?\s*|untuk\s+|muat\s+)(\d{1,4})\b/u', $text, $m)) {
            return (int) $m[1];
        }
        if (preg_match('/\b(\d{1,4})\s*(?:orang|org|peserta|kursi|mahasiswa|tamu)\b/u', $text, $m)) {
            return (int) $m[1];
        }

        return null;
    }

    private function matchFloor(string $text): ?int
    {
        if (preg_match('/\b(?:lantai|lt\.?)\s*(\d{1,2})\b/u', $text, $m)) {
            return (int) $m[1];
        }

        return null;
    }

    private function matchFaculties(string $text): array
    {
        $matched = [];
        foreach (self::FACULTY_ALIASES as $code => $aliases) {
            foreach ($aliases as $alias) {
                if (preg_match('/\b' . preg_quote($alias, '/') . '\b/u', $text)) {
                    $matched[] = $code;
                    break;
                }
            }
        }

        return array_values(array_unique($matched));
    }

    private function matchKeywordsMap(string $text, array $map): array
    {
        $matched = [];
        foreach ($map as $canonical => $keywords) {
            foreach ($keywords as $kw) {
                if (preg_match('/\b' . preg_quote($kw, '/') . '\b/u', $text)) {
                    $matched[] = $canonical;
                    break;
                }
            }
        }

        return array_values(array_unique($matched));
    }

    private function matchDate(string $text): ?string
    {
        if (preg_match('/\b(20\d{2}-\d{2}-\d{2})\b/', $text, $m)) {
            return $m[1];
        }
        if (str_contains($text, 'lusa')) {
            return Carbon::today()->addDays(2)->toDateString();
        }
        if (str_contains($text, 'besok')) {
            return Carbon::tomorrow()->toDateString();
        }
        if (str_contains($text, 'hari ini')) {
            return Carbon::today()->toDateString();
        }

        return null;
    }

    private function matchTimeRange(string $text): array
    {
        if (preg_match('/\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:-|s\.?d\.?|sampai|hingga)\s*([01]?\d|2[0-3])[:.]([0-5]\d)\b/u', $text, $m)) {
            $start = sprintf('%02d:%s', (int) $m[1], $m[2]);
            $end = sprintf('%02d:%s', (int) $m[3], $m[4]);
            if ($end > $start) {
                return [$start, $end];
            }
        }

        return [null, null];
    }

    private function extractSearchTokens(string $message): array
    {
        $stopWords = [
            'cari', 'carikan', 'butuh', 'ingin', 'mau', 'tolong', 'ruangan', 'ruang', 'yang', 'ada',
            'untuk', 'dengan', 'dan', 'atau', 'di', 'ke', 'dari', 'bisa', 'mohon', 'dong', 'minimal',
            'orang', 'peserta', 'lantai', 'kapasitas', 'hari', 'ini', 'besok', 'jam', 'pukul',
        ];

        $words = preg_split('/[\s,.;:!?()]+/u', mb_strtolower($message), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return array_values(array_filter(
            $words,
            fn (string $w) => mb_strlen($w) >= 3 && ! in_array($w, $stopWords, true) && ! ctype_digit($w)
        ));
    }

    private function isGreetingOnly(string $message, array $criteria): bool
    {
        $hasCriteria = $criteria['min_capacity'] !== null
            || $criteria['floor'] !== null
            || $criteria['faculty_codes'] !== []
            || $criteria['categories'] !== []
            || $criteria['layout_type'] !== null
            || $criteria['facilities'] !== []
            || $criteria['start_time'] !== null;

        if ($hasCriteria) {
            return false;
        }

        $clean = trim(mb_strtolower($message));

        return (bool) preg_match('/^(halo|hai|hi|hello|selamat\s+(pagi|siang|sore|malam)|help|bantuan|permisi|tes|test)[!.\s?]*$/u', $clean);
    }

    private function summarizeCriteriaLabels(array $criteria, string $targetDate): array
    {
        $parts = [];
        if ($criteria['categories'] !== []) {
            $parts[] = implode('/', $criteria['categories']);
        }
        if ($criteria['faculty_codes'] !== []) {
            $parts[] = 'fakultas ' . implode(', ', $criteria['faculty_codes']);
        }
        if ($criteria['min_capacity'] !== null) {
            $parts[] = "kapasitas ≥ {$criteria['min_capacity']} orang";
        }
        if ($criteria['floor'] !== null) {
            $parts[] = "lantai {$criteria['floor']}";
        }
        if ($criteria['layout_type'] !== null) {
            $parts[] = "tata letak {$criteria['layout_type']}";
        }
        if ($criteria['facilities'] !== []) {
            $parts[] = 'fasilitas ' . implode(', ', $criteria['facilities']);
        }
        if ($criteria['start_time'] && $criteria['end_time']) {
            $parts[] = "kosong {$targetDate} pukul {$criteria['start_time']}–{$criteria['end_time']}";
        }

        return $parts;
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
    private function callGroq(string $systemPrompt, array $messages): string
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
                'messages' => array_merge(
                    [['role' => 'system', 'content' => $systemPrompt]],
                    $messages
                ),
            ])
            ->throw();

        return (string) $response->json('choices.0.message.content', '');
    }

    private function decodeJsonPayload(string $rawText): ?array
    {
        $cleaned = trim($rawText);
        if (str_starts_with($cleaned, '```')) {
            $cleaned = preg_replace('/^```(?:json)?\s*|\s*```$/i', '', $cleaned) ?? $cleaned;
        }

        $decoded = json_decode($cleaned, true);

        return is_array($decoded) ? $decoded : null;
    }

    private function mapRecommendedRooms(string $rawText, Collection $availableRooms, string $key, int $limit): array
    {
        $decoded = $this->decodeJsonPayload($rawText);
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

    private function recommendAlternativesLocally(Room $targetRoom, Collection $availableRooms, string $focus): array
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
                'reason' => $this->buildLocalAlternativeReason($targetRoom, $candidate, $focus, $sharedFacilities, $floorDiff),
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

        return $scored->map(
            fn (array $entry) => $this->formatRoomRecommendation($entry['room'], $entry['reason'])
        )->all();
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

    private function buildLocalAlternativeReason(
        Room $targetRoom,
        Room $candidate,
        string $focus,
        array $sharedFacilities,
        int $floorDiff,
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
