<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Room;
use App\Models\User;
use Database\Seeders\CategorySeeder;
use Database\Seeders\FacultySeeder;
use Database\Seeders\RoomSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AiRecommendationTest extends TestCase
{
    use RefreshDatabase;

    private function seedRooms(): void
    {
        $this->seed([
            FacultySeeder::class,
            CategorySeeder::class,
            RoomSeeder::class,
        ]);
    }

    public function test_room_seeder_populates_new_columns_and_unavailable_rooms(): void
    {
        $this->seedRooms();

        $unavailable = Room::where('status', 'unavailable')->get();
        $available = Room::where('status', 'available')->get();

        $this->assertGreaterThanOrEqual(1, $unavailable->count());
        $this->assertLessThanOrEqual(2, $unavailable->count());
        $this->assertGreaterThan(0, $available->count());
        $this->assertSame(0, Room::whereNotIn('status', ['available', 'unavailable'])->count());

        $sample = $unavailable->first();
        $this->assertIsInt($sample->floor);
        $this->assertNotEmpty($sample->layout_type);
        $this->assertNotEmpty($sample->facilities);
        $this->assertStringContainsString(',', $sample->facilities);
    }

    public function test_recommend_alternatives_validates_request_payload(): void
    {
        $this->seedRooms();

        $response = $this->postJson('/api/ai/recommend-alternatives', [
            'room_id' => 999999,
            'focus' => 'invalid_focus',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['room_id', 'focus']);
    }

    public function test_recommend_alternatives_falls_back_to_local_scoring_when_no_api_key_configured(): void
    {
        $this->seedRooms();

        config([
            'services.ai.provider' => null,
            'services.gemini.api_key' => null,
            'services.groq.api_key' => null,
        ]);

        $targetRoom = Room::where('status', 'unavailable')->firstOrFail();

        $response = $this->postJson('/api/ai/recommend-alternatives', [
            'room_id' => $targetRoom->room_id,
            'focus' => 'capacity',
        ]);

        $response->assertOk()
            ->assertJsonPath('provider', 'local')
            ->assertJsonPath('focus', 'capacity')
            ->assertJsonCount(3, 'alternatives')
            ->assertJsonStructure([
                'provider',
                'focus',
                'alternatives' => [
                    '*' => ['room_id', 'name', 'capacity', 'floor', 'status', 'reason'],
                ],
            ]);

        $returnedStatuses = collect($response->json('alternatives'))->pluck('status')->unique()->all();
        $this->assertSame(['available'], $returnedStatuses);
    }

    public function test_recommend_alternatives_uses_gemini_api_and_only_returns_available_rooms(): void
    {
        $this->seedRooms();

        config([
            'services.ai.provider' => 'gemini',
            'services.gemini.api_key' => 'fake-gemini-key',
            'services.gemini.model' => 'gemini-2.5-flash',
        ]);

        $unavailableRooms = Room::where('status', 'unavailable')->orderBy('room_id')->get();
        $targetRoom = $unavailableRooms->firstOrFail();
        $otherUnavailable = $unavailableRooms->last();
        $availableRooms = Room::where('status', 'available')->orderBy('room_id')->take(2)->get();

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'text' => json_encode([
                                        'alternatives' => [
                                            ['room_id' => $otherUnavailable->room_id, 'reason' => 'Tidak boleh muncul'],
                                            ['room_id' => $availableRooms[0]->room_id, 'reason' => 'Kapasitas paling mendekati.'],
                                            ['room_id' => $availableRooms[1]->room_id, 'reason' => 'Fasilitas lengkap dan tersedia.'],
                                        ],
                                    ]),
                                ],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $response = $this->postJson('/api/ai/recommend-alternatives', [
            'room_id' => $targetRoom->room_id,
            'focus' => 'capacity',
        ]);

        $response->assertOk()
            ->assertJsonPath('provider', 'gemini')
            ->assertJsonPath('focus', 'capacity')
            ->assertJsonCount(2, 'alternatives')
            ->assertJsonPath('alternatives.0.room_id', $availableRooms[0]->room_id)
            ->assertJsonPath('alternatives.0.reason', 'Kapasitas paling mendekati.')
            ->assertJsonPath('alternatives.1.room_id', $availableRooms[1]->room_id);

        Http::assertSent(function ($request) use ($otherUnavailable) {
            $prompt = $request['contents'][0]['parts'][0]['text'] ?? '';

            return str_contains($request->url(), 'generativelanguage.googleapis.com')
                && str_contains($prompt, 'Fokus pencarian: capacity')
                && ! str_contains($prompt, $otherUnavailable->name);
        });
    }

    public function test_recommend_alternatives_supports_groq_api(): void
    {
        $this->seedRooms();

        config([
            'services.ai.provider' => 'groq',
            'services.groq.api_key' => 'fake-groq-key',
            'services.groq.model' => 'llama-3.3-70b-versatile',
        ]);

        $targetRoom = Room::where('status', 'unavailable')->firstOrFail();
        $availableRoom = Room::where('status', 'available')->firstOrFail();

        Http::fake([
            'https://api.groq.com/openai/v1/chat/completions' => Http::response([
                'choices' => [
                    [
                        'message' => [
                            'content' => json_encode([
                                'alternatives' => [
                                    ['room_id' => $availableRoom->room_id, 'reason' => 'Berada di lantai yang sesuai.'],
                                ],
                            ]),
                        ],
                    ],
                ],
            ], 200),
        ]);

        $response = $this->postJson('/api/ai/recommend-alternatives', [
            'room_id' => $targetRoom->room_id,
            'focus' => 'floor',
        ]);

        $response->assertOk()
            ->assertJsonPath('provider', 'groq')
            ->assertJsonPath('focus', 'floor')
            ->assertJsonCount(1, 'alternatives')
            ->assertJsonPath('alternatives.0.room_id', $availableRoom->room_id)
            ->assertJsonPath('alternatives.0.floor', $availableRoom->floor)
            ->assertJsonPath('alternatives.0.reason', 'Berada di lantai yang sesuai.');
    }

    public function test_recommend_alternatives_returns_502_when_ai_api_fails(): void
    {
        $this->seedRooms();

        config([
            'services.ai.provider' => 'gemini',
            'services.gemini.api_key' => 'fake-gemini-key',
        ]);

        $targetRoom = Room::where('status', 'unavailable')->firstOrFail();

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response(['error' => 'upstream error'], 500),
        ]);

        $response = $this->postJson('/api/ai/recommend-alternatives', [
            'room_id' => $targetRoom->room_id,
            'focus' => 'balanced',
        ]);

        $response->assertStatus(502)
            ->assertJsonStructure(['message']);
    }

    public function test_ai_chat_validates_message_and_handles_greetings(): void
    {
        $this->seedRooms();

        $this->postJson('/api/ai/chat', ['message' => 'a'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['message']);

        $this->postJson('/api/ai/chat', ['message' => 'Halo'])
            ->assertOk()
            ->assertJsonPath('provider', 'local')
            ->assertJsonCount(0, 'recommendations');
    }

    public function test_ai_chat_finds_rooms_matching_typed_criteria_and_respects_schedule(): void
    {
        $this->seed([
            FacultySeeder::class,
            CategorySeeder::class,
            UserSeeder::class,
            RoomSeeder::class,
        ]);

        config([
            'services.ai.provider' => null,
            'services.gemini.api_key' => null,
            'services.groq.api_key' => null,
        ]);

        $response = $this->postJson('/api/ai/chat', [
            'message' => 'Cari ruang rapat kapasitas 20 orang di FTK dengan AC dan whiteboard',
        ]);

        $response->assertOk()
            ->assertJsonPath('provider', 'local')
            ->assertJsonPath('recommendations.0.name', 'Ruang Rapat FTK');

        // Booking bentrok pada jam 09:00-11:00 harus mengecualikan Ruang Rapat FTK saat user tanya jam tersebut
        $ftkMeeting = Room::where('name', 'Ruang Rapat FTK')->firstOrFail();
        $user = User::where('email', 'user@kampus.test')->firstOrFail();
        $booking = Booking::create([
            'user_id' => $user->id,
            'booking_code' => 'BK-20261221-CHAT',
            'borrower_name' => 'Sari',
            'identity_number' => '2215051099',
            'email' => 'user@kampus.test',
            'phone' => '081234567890',
            'unit' => 'HMJ TI',
            'activity_name' => 'Rapat Himpunan',
            'start_date' => '2026-12-21',
            'end_date' => '2026-12-21',
            'start_time' => '09:00:00',
            'end_time' => '11:00:00',
            'participants' => 15,
            'status' => 'approved',
        ]);
        $booking->rooms()->attach([$ftkMeeting->room_id]);

        $conflictCheck = $this->postJson('/api/ai/chat', [
            'message' => 'Cari ruang rapat di FTK tanggal 2026-12-21 jam 09:00-11:00',
        ]);

        $conflictCheck->assertOk()
            ->assertJsonCount(0, 'recommendations');
    }

    public function test_ai_chat_supports_gemini_and_falls_back_locally_on_upstream_error(): void
    {
        $this->seedRooms();

        config([
            'services.ai.provider' => 'gemini',
            'services.gemini.api_key' => 'fake-gemini-key',
            'services.gemini.model' => 'gemini-2.5-flash',
        ]);

        $availableRoom = Room::where('status', 'available')->firstOrFail();
        $unavailableRoom = Room::where('status', 'unavailable')->firstOrFail();

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::sequence()
                ->push([
                    'candidates' => [
                        [
                            'content' => [
                                'parts' => [
                                    [
                                        'text' => json_encode([
                                            'reply' => 'Berikut ruangan yang cocok dengan kebutuhan Anda.',
                                            'recommendations' => [
                                                ['room_id' => $unavailableRoom->room_id, 'reason' => 'Harus difilter'],
                                                ['room_id' => $availableRoom->room_id, 'reason' => 'Sesuai kriteria Anda.'],
                                            ],
                                        ]),
                                    ],
                                ],
                            ],
                        ],
                    ],
                ], 200)
                ->push(['error' => 'upstream down'], 500),
        ]);

        $this->postJson('/api/ai/chat', [
            'message' => 'Butuh ruang kuliah dengan proyektor',
        ])
            ->assertOk()
            ->assertJsonPath('provider', 'gemini')
            ->assertJsonPath('reply', 'Berikut ruangan yang cocok dengan kebutuhan Anda.')
            ->assertJsonCount(1, 'recommendations')
            ->assertJsonPath('recommendations.0.room_id', $availableRoom->room_id);

        // Saat Gemini error, chatbot fallback ke engine lokal tanpa crash 502
        $this->postJson('/api/ai/chat', [
            'message' => 'Butuh aula kapasitas 150 orang',
        ])
            ->assertOk()
            ->assertJsonPath('provider', 'local');
    }

    public function test_ai_chat_stream_returns_sse_chunks_and_supports_gemini_sse(): void
    {
        $this->seedRooms();

        config([
            'services.ai.provider' => 'gemini',
            'services.gemini.api_key' => 'fake-gemini-key',
            'services.gemini.model' => 'gemini-2.5-flash',
        ]);

        $availableRoom = Room::where('status', 'available')->firstOrFail();

        $chunk1 = json_encode([
            'candidates' => [
                ['content' => ['parts' => [['text' => '{"reply":"Ruang Rapat ']]]],
            ],
        ]);
        $chunk2 = json_encode([
            'candidates' => [
                ['content' => ['parts' => [['text' => 'tersedia untuk Anda.","recommendations":[{"room_id":' . $availableRoom->room_id . ',"reason":"Cocok."}]}']]]],
            ],
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response(
                "data: {$chunk1}\n\ndata: {$chunk2}\n\n",
                200,
                ['Content-Type' => 'text/event-stream']
            ),
        ]);

        $response = $this->post('/api/ai/chat-stream', [
            'message' => 'Cari ruang rapat dengan AC dan proyektor',
        ]);

        $response->assertOk();
        $this->assertStringContainsString('text/event-stream', (string) $response->headers->get('Content-Type'));

        $streamedContent = $response->streamedContent();
        $this->assertStringContainsString('event: start', $streamedContent);
        $this->assertStringContainsString('event: delta', $streamedContent);
        $this->assertStringContainsString('Ruang Rapat tersedia untuk Anda.', str_replace(
            ["\"}\n\nevent: delta\ndata: {\"text\":\"", 'event: delta'],
            '',
            $streamedContent
        ) ?: $streamedContent);
        $this->assertStringContainsString('event: meta', $streamedContent);
        $this->assertStringContainsString('event: done', $streamedContent);

        Http::assertSent(function ($request) {
            return str_contains($request->url(), 'streamGenerateContent?alt=sse')
                && filled($request['system_instruction']['parts'][0]['text'] ?? null);
        });
    }
}
