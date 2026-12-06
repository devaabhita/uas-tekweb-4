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

    public function test_rektorat_and_admin_fakultas_can_create_room(): void
    {
        $this->seed([
            FacultySeeder::class,
            CategorySeeder::class,
            UserSeeder::class,
        ]);

        $fip = Faculty::where('code', 'FIP')->firstOrFail();
        $category = Category::firstOrFail();

        $rektorat = User::where('email', 'rektorat@kampus.test')->firstOrFail();
        Sanctum::actingAs($rektorat);

        $this->post('/api/rooms', [
            'faculty_id' => $fip->faculty_id,
            'category_id' => $category->category_id,
            'name' => 'Ruang Baru Rektorat',
            'capacity' => 45,
            'floor' => 2,
            'layout_type' => 'klasikal',
            'status' => 'available',
            'facilities' => 'AC, Proyektor',
            'description' => 'Ruangan tambahan',
        ], ['Accept' => 'application/json'])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Ruang Baru Rektorat');

        $adminFip = User::where('email', 'admin.fip@kampus.test')->firstOrFail();
        Sanctum::actingAs($adminFip);

        $this->post('/api/rooms', [
            'faculty_id' => $fip->faculty_id,
            'category_id' => $category->category_id,
            'name' => 'Ruang Baru Admin FIP',
            'capacity' => 30,
            'floor' => 1,
            'layout_type' => 'diskusi',
            'status' => 'available',
            'facilities' => '',
            'description' => '',
        ], ['Accept' => 'application/json'])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Ruang Baru Admin FIP');
    }
}
