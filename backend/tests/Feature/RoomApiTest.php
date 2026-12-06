<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Faculty;
use App\Models\User;
use Database\Seeders\CategorySeeder;
use Database\Seeders\FacultySeeder;
use Database\Seeders\RoomSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoomApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_endpoints_return_rooms_faculties_and_categories(): void
    {
        $this->seed([
            FacultySeeder::class,
            CategorySeeder::class,
            RoomSeeder::class,
        ]);

        $this->getJson('/api/faculties')
            ->assertOk()
            ->assertJsonCount(8);

        $this->getJson('/api/categories')
            ->assertOk()
            ->assertJsonCount(4);

        $this->getJson('/api/rooms')
            ->assertOk()
            ->assertJsonCount(32, 'data');

        $this->getJson('/api/rooms?per_page=100')
            ->assertOk()
            ->assertJsonCount(32, 'data')
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'room_id',
                        'faculty_id',
                        'category_id',
                        'name',
                        'capacity',
                        'floor',
                        'layout_type',
                        'facilities',
                        'status',
                        'faculty' => ['faculty_id', 'name', 'code', 'building'],
                        'category' => ['category_id', 'category'],
                    ],
                ],
            ]);
    }
}
