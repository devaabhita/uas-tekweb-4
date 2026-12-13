<?php

namespace App\Services;

use App\Models\Room;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class RoomCriteriaMatcher
{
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

    public function extractCriteria(
        string $message,
        array $history,
        ?string $requestedDate,
        ?string $requestedStartTime,
        ?string $requestedEndTime,
    ): array {
        $userTexts = collect($history)
            ->where('role', 'user')
            ->pluck('content')
            ->push($message)
            ->map(fn ($t) => mb_strtolower((string) $t))
            ->values();

        $currentLower = mb_strtolower($message);

        $minCapacity = $this->resolveFromHistory($currentLower, $userTexts, fn (string $t) => $this->matchCapacity($t));
        $floor = $this->resolveFromHistory($currentLower, $userTexts, fn (string $t) => $this->matchFloor($t));
        $facultyCodes = $this->resolveFromHistory($currentLower, $userTexts, fn (string $t) => $this->matchFaculties($t), []);
        $categories = $this->resolveFromHistory($currentLower, $userTexts, fn (string $t) => $this->matchKeywordsMap($t, self::CATEGORY_KEYWORDS), []);
        $layoutTypes = $this->resolveFromHistory($currentLower, $userTexts, fn (string $t) => $this->matchKeywordsMap($t, self::LAYOUT_KEYWORDS), []);

        $facilities = [];
        foreach ($userTexts as $text) {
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
            'layout_type' => $layoutTypes[0] ?? null,
            'facilities' => $facilities,
            'date' => $date,
            'start_time' => $startTime,
            'end_time' => $endTime,
        ];
    }

    public function isGreetingOnly(string $message, array $criteria): bool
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

    public function rankRoomsForCriteria(Collection $availableRooms, array $criteria, string $rawMessage): Collection
    {
        $hasTimeWindow = ! empty($criteria['start_time']) && ! empty($criteria['end_time']);

        return $availableRooms
            ->map(fn (Room $room) => $this->scoreRoomForCriteria($room, $criteria, $hasTimeWindow, $rawMessage))
            ->filter(fn (array $entry) => $entry['eligible'] && $entry['score'] > 0)
            ->sort(fn (array $a, array $b) => $a['score'] === $b['score']
                ? $a['room']->room_id <=> $b['room']->room_id
                : $b['score'] <=> $a['score'])
            ->take(5)
            ->values();
    }

    public function summarizeCriteriaLabels(array $criteria, string $targetDate): array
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

    public function rankAlternativeRooms(Room $targetRoom, Collection $availableRooms, string $focus): Collection
    {
        $targetFacilities = $this->parseFacilities($targetRoom->facilities);

        return $availableRooms
            ->map(function (Room $candidate) use ($targetRoom, $targetFacilities, $focus) {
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
            ->sort(fn (array $a, array $b) => $a['score'] === $b['score']
                ? $a['room']->room_id <=> $b['room']->room_id
                : $b['score'] <=> $a['score'])
            ->take(3)
            ->values();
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
            return $this->ineligibleRoomResult($room);
        }

        $scorers = [
            fn () => $this->scoreFaculty($room, $criteria),
            fn () => $this->scoreCategory($room, $criteria),
            fn () => $this->scoreFloor($room, $criteria),
            fn () => $this->scoreLayout($room, $criteria),
            fn () => $this->scoreCapacity($room, $criteria),
            fn () => $this->scoreFacilities($room, $criteria),
        ];

        $score = 0;
        $reasons = [];

        foreach ($scorers as $scorer) {
            $result = $scorer();
            if ($result === null) {
                return $this->ineligibleRoomResult($room);
            }
            $score += $result['score'];
            if ($result['reason'] !== null) {
                $reasons[] = $result['reason'];
            }
        }

        $tokenHits = $this->countSearchTokenHits($room, $rawMessage);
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

    private function ineligibleRoomResult(Room $room): array
    {
        return ['room' => $room, 'score' => -1, 'eligible' => false, 'reason' => ''];
    }

    /**
     * @return array{score: int, reason: ?string}|null
     */
    private function scoreFaculty(Room $room, array $criteria): ?array
    {
        if (empty($criteria['faculty_codes'])) {
            return ['score' => 0, 'reason' => null];
        }

        $roomFaculty = strtoupper((string) $room->faculty?->code);
        if (! in_array($roomFaculty, $criteria['faculty_codes'], true)) {
            return null;
        }

        return [
            'score' => 300,
            'reason' => "berada di {$room->faculty?->code} ({$room->faculty?->building})",
        ];
    }

    /**
     * @return array{score: int, reason: ?string}|null
     */
    private function scoreCategory(Room $room, array $criteria): ?array
    {
        if (empty($criteria['categories'])) {
            return ['score' => 0, 'reason' => null];
        }

        $roomCat = mb_strtolower((string) $room->category?->category);
        if (! in_array($roomCat, $criteria['categories'], true)) {
            return null;
        }

        return [
            'score' => 260,
            'reason' => "kategori {$room->category?->category}",
        ];
    }

    /**
     * @return array{score: int, reason: ?string}|null
     */
    private function scoreFloor(Room $room, array $criteria): ?array
    {
        if ($criteria['floor'] === null) {
            return ['score' => 0, 'reason' => null];
        }

        if ((int) $room->floor !== (int) $criteria['floor']) {
            return null;
        }

        return [
            'score' => 180,
            'reason' => "berada di lantai {$room->floor}",
        ];
    }

    /**
     * @return array{score: int, reason: ?string}|null
     */
    private function scoreLayout(Room $room, array $criteria): ?array
    {
        if ($criteria['layout_type'] === null) {
            return ['score' => 0, 'reason' => null];
        }

        if ($room->layout_type !== $criteria['layout_type']) {
            return null;
        }

        return [
            'score' => 160,
            'reason' => "tata letak {$room->layout_type}",
        ];
    }

    /**
     * @return array{score: int, reason: ?string}|null
     */
    private function scoreCapacity(Room $room, array $criteria): ?array
    {
        if ($criteria['min_capacity'] === null) {
            return ['score' => 0, 'reason' => null];
        }

        $needed = (int) $criteria['min_capacity'];
        if ($room->capacity < $needed) {
            return null;
        }

        $excess = $room->capacity - $needed;

        return [
            'score' => max(80, 260 - min(180, $excess)),
            'reason' => "kapasitas {$room->capacity} orang (mencukupi kebutuhan {$needed} orang)",
        ];
    }

    /**
     * @return array{score: int, reason: ?string}|null
     */
    private function scoreFacilities(Room $room, array $criteria): ?array
    {
        if (empty($criteria['facilities'])) {
            return ['score' => 0, 'reason' => null];
        }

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
            return null;
        }

        $score = count($matchedFacilities) * 140;
        if (count($matchedFacilities) === count($criteria['facilities'])) {
            $score += 100;
        }

        return [
            'score' => $score,
            'reason' => 'fasilitas lengkap (' . implode(', ', $matchedFacilities) . ')',
        ];
    }

    private function countSearchTokenHits(Room $room, string $rawMessage): int
    {
        $searchable = mb_strtolower(implode(' ', array_filter([
            $room->name,
            $room->description,
            $room->facilities,
            $room->category?->category,
            $room->faculty?->code,
            $room->faculty?->name,
            $room->faculty?->building,
        ])));

        $tokenHits = 0;
        foreach ($this->extractSearchTokens($rawMessage) as $token) {
            if (str_contains($searchable, $token)) {
                $tokenHits++;
            }
        }

        return $tokenHits;
    }

    private function resolveFromHistory(
        string $currentLower,
        Collection $userTexts,
        callable $matcher,
        mixed $emptyValue = null,
    ): mixed {
        $result = $matcher($currentLower);
        if ($result !== $emptyValue) {
            return $result;
        }

        foreach ($userTexts->reverse() as $text) {
            $candidate = $matcher($text);
            if ($candidate !== $emptyValue) {
                return $candidate;
            }
        }

        return $emptyValue;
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
