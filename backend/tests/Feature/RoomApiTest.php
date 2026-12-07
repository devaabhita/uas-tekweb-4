<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Category;
use App\Models\Faculty;
use App\Models\Room;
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

    public function test_admins_can_create_rooms_and_see_ftk_rooms(): void
    {
        $this->seed([
            FacultySeeder::class,
            CategorySeeder::class,
            UserSeeder::class,
            RoomSeeder::class,
        ]);

        $ftk = Faculty::where('code', 'FTK')->firstOrFail();
        $category = Category::firstOrFail();
        $adminFtk = User::where('email', 'admin.ftk@kampus.test')->firstOrFail();

        Sanctum::actingAs($adminFtk);

        $this->postJson('/api/rooms', [
            'category_id' => $category->category_id,
            'name' => 'Laboratorium Robotika FTK',
            'capacity' => 35,
            'floor' => 2,
            'layout_type' => 'praktikum',
            'status' => 'available',
            'facilities' => 'AC, Wi-Fi',
            'description' => 'Lab baru FTK',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.faculty_id', $ftk->faculty_id)
            ->assertJsonPath('data.name', 'Laboratorium Robotika FTK');

        $this->getJson('/api/rooms?per_page=1000')
            ->assertOk()
            ->assertJsonCount(33, 'data');
    }

    public function test_room_detail_supports_slug_and_returns_availability_windows(): void
    {
        $this->seed([
            FacultySeeder::class,
            CategorySeeder::class,
            UserSeeder::class,
            RoomSeeder::class,
        ]);

        $user = User::where('email', 'user@kampus.test')->firstOrFail();
        $room = Room::where('status', 'available')->firstOrFail();

        $booking = Booking::create([
            'user_id' => $user->id,
            'booking_code' => 'BK-20261220-TEST',
            'borrower_name' => 'Budi Mahasiswa',
            'identity_number' => '2215051001',
            'email' => 'user@kampus.test',
            'phone' => '081234567890',
            'unit' => 'BEM FTK',
            'activity_name' => 'Workshop Web',
            'start_date' => '2026-12-20',
            'end_date' => '2026-12-20',
            'start_time' => '13:20:00',
            'end_time' => '15:20:00',
            'participants' => 25,
            'status' => 'approved',
        ]);
        $booking->rooms()->attach([$room->room_id]);

        $this->getJson("/api/rooms/{$room->slug}?availability_date=2026-12-20")
            ->assertOk()
            ->assertJsonPath('data.room_id', $room->room_id)
            ->assertJsonPath('data.availability.date', '2026-12-20')
            ->assertJsonPath('data.availability.booked_slots.0.start_time', '13:20')
            ->assertJsonPath('data.availability.booked_slots.0.end_time', '15:20')
            ->assertJsonPath('data.availability.available_windows.0.start_time', '07:30')
            ->assertJsonPath('data.availability.available_windows.0.end_time', '13:20')
            ->assertJsonPath('data.availability.available_windows.1.start_time', '15:20')
            ->assertJsonPath('data.availability.available_windows.1.end_time', '23:20');
    }
}
