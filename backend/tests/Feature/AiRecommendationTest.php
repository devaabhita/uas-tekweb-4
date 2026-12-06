<?php

namespace Tests\Feature;

use App\Models\Room;
use Database\Seeders\CategorySeeder;
use Database\Seeders\FacultySeeder;
use Database\Seeders\RoomSeeder;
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
}
