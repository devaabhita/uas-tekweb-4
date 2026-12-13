<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Models\Booking;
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

class BookingAndUserRoleTest extends TestCase
{
    use RefreshDatabase;

    private function seedAll(): void
    {
        $this->seed([
            FacultySeeder::class,
            CategorySeeder::class,
            UserSeeder::class,
            RoomSeeder::class,
        ]);
    }

    public function test_register_always_creates_user_role_and_returns_token(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Budi Mahasiswa',
            'email' => 'budi@kampus.test',
            'password' => 'secret123',
            'role' => 'rektorat', // harus diabaikan oleh backend
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('role', 'user')
            ->assertJsonPath('user.email', 'budi@kampus.test')
            ->assertJsonStructure(['token', 'user', 'role']);

        $this->assertDatabaseHas('users', [
            'email' => 'budi@kampus.test',
            'role' => 'user',
            'faculty_id' => null,
        ]);
    }

    public function test_user_role_cannot_manage_rooms_or_faculties(): void
    {
        $this->seedAll();

        $user = User::where('email', 'user@kampus.test')->firstOrFail();
        $room = Room::firstOrFail();
        Sanctum::actingAs($user);

        $this->postJson('/api/rooms', [
            'faculty_id' => $room->faculty_id,
            'category_id' => $room->category_id,
            'name' => 'Ruang Ilegal',
            'capacity' => 20,
            'floor' => 1,
        ])->assertStatus(403);

        $this->putJson("/api/rooms/{$room->room_id}", ['name' => 'Diubah User'])
            ->assertStatus(403);

        $this->deleteJson("/api/rooms/{$room->room_id}")
            ->assertStatus(403);

        $this->postJson('/api/faculties', [
            'name' => 'Fakultas Baru',
            'code' => 'FB',
            'building' => 'Gedung FB',
        ])->assertStatus(403);
    }

    public function test_user_can_create_and_view_own_bookings_and_admin_can_process_them(): void
    {
        $this->seedAll();

        $peminjam = User::where('email', 'user@kampus.test')->firstOrFail();
        $otherUser = User::create([
            'name' => 'User Lain',
            'email' => 'other@kampus.test',
            'password' => 'password123',
            'role' => 'user',
            'faculty_id' => null,
        ]);

        $fip = Faculty::where('code', 'FIP')->firstOrFail();
        $fbs = Faculty::where('code', 'FBS')->firstOrFail();

        $fipRoom = Room::where('faculty_id', $fip->faculty_id)
            ->where('status', 'available')
            ->firstOrFail();
        $fbsRoom = Room::where('faculty_id', $fbs->faculty_id)
            ->where('status', 'available')
            ->firstOrFail();

        Sanctum::actingAs($peminjam);

        $createRes = $this->postJson('/api/bookings', [
            'room_ids' => [$fipRoom->room_id],
            'borrower_name' => 'Budi Mahasiswa',
            'identity_number' => '2215051001',
            'email' => 'user@kampus.test',
            'phone' => '081234567890',
            'unit' => 'BEM FIP',
            'activity_name' => 'Seminar Pendidikan',
            'start_date' => '2026-12-10',
            'end_date' => '2026-12-10',
            'start_time' => '07:30',
            'end_time' => '11:20',
            'participants' => 30,
        ]);

        $createRes->assertStatus(201)
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.rooms.0.room_id', $fipRoom->room_id);

        $fipBookingId = $createRes->json('data.booking_id');

        // Booking user lain di fakultas FBS
        Sanctum::actingAs($otherUser);
        $this->postJson('/api/bookings', [
            'room_ids' => [$fbsRoom->room_id],
            'borrower_name' => 'Sari Mahasiswa',
            'identity_number' => '2215051002',
            'email' => 'other@kampus.test',
            'phone' => '081234567891',
            'unit' => 'BEM FBS',
            'activity_name' => 'Pentas Seni Mahasiswa',
            'start_date' => '2026-12-11',
            'end_date' => '2026-12-11',
            'start_time' => '08:30',
            'end_time' => '11:20',
            'participants' => 25,
        ])->assertStatus(201);

        // User peminjam hanya melihat miliknya (1 booking)
        Sanctum::actingAs($peminjam);
        $this->getJson('/api/bookings')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.booking_id', $fipBookingId);

        // User biasa tidak boleh approve/reject
        $this->patchJson("/api/bookings/{$fipBookingId}/status", ['status' => 'approved'])
            ->assertStatus(403);

        // Admin FBS hanya melihat booking FBS (tidak bisa approve booking FIP)
        $adminFbs = User::where('email', 'admin.fbs@kampus.test')->firstOrFail();
        Sanctum::actingAs($adminFbs);
        $this->getJson('/api/bookings')->assertOk()->assertJsonCount(1);
        $this->patchJson("/api/bookings/{$fipBookingId}/status", ['status' => 'approved'])
            ->assertStatus(403);

        // Admin FIP bisa melihat & menyetujui booking FIP
        $adminFip = User::where('email', 'admin.fip@kampus.test')->firstOrFail();
        Sanctum::actingAs($adminFip);
        $this->getJson('/api/bookings')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.booking_id', $fipBookingId);

        $this->patchJson("/api/bookings/{$fipBookingId}/status", ['status' => 'approved'])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $this->assertSame(BookingStatus::Approved, Booking::findOrFail($fipBookingId)->status);

        // Rektorat melihat semua booking (2 booking)
        $rektorat = User::where('email', 'rektorat@kampus.test')->firstOrFail();
        Sanctum::actingAs($rektorat);
        $this->getJson('/api/bookings')->assertOk()->assertJsonCount(2);
    }

    public function test_booking_time_only_allows_lecture_session_a_to_p_schedule(): void
    {
        $this->seedAll();

        $user = User::where('email', 'user@kampus.test')->firstOrFail();
        $room = Room::where('status', 'available')->firstOrFail();
        Sanctum::actingAs($user);

        $this->postJson('/api/bookings', [
            'room_ids' => [$room->room_id],
            'borrower_name' => 'Budi Mahasiswa',
            'identity_number' => '2215051001',
            'email' => 'user@kampus.test',
            'phone' => '081234567890',
            'unit' => 'BEM FIP',
            'activity_name' => 'Rapat Pengurus',
            'start_date' => '2026-12-10',
            'end_date' => '2026-12-10',
            'start_time' => '08:00',
            'end_time' => '15:45',
            'participants' => 20,
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['start_time', 'end_time']);
    }

    public function test_user_cannot_book_overlapping_time_after_admin_approval(): void
    {
        $this->seedAll();

        $user1 = User::where('email', 'user@kampus.test')->firstOrFail();
        $user2 = User::create([
            'name' => 'User Dua',
            'email' => 'user2@kampus.test',
            'password' => 'password123',
            'role' => 'user',
            'faculty_id' => null,
        ]);

        $fip = Faculty::where('code', 'FIP')->firstOrFail();
        $room = Room::where('faculty_id', $fip->faculty_id)
            ->where('status', 'available')
            ->firstOrFail();
        $adminFip = User::where('email', 'admin.fip@kampus.test')->firstOrFail();

        $basePayload = [
            'room_ids' => [$room->room_id],
            'borrower_name' => 'Peminjam Satu',
            'identity_number' => '2215051001',
            'email' => 'user@kampus.test',
            'phone' => '081234567890',
            'unit' => 'BEM FIP',
            'activity_name' => 'Seminar Siang',
            'start_date' => '2026-12-15',
            'end_date' => '2026-12-15',
            'start_time' => '12:30',
            'end_time' => '15:20',
            'participants' => 20,
        ];

        // User 1 booking Sesi F-H (12:30 - 15:20)
        Sanctum::actingAs($user1);
        $b1 = $this->postJson('/api/bookings', $basePayload)->assertStatus(201);
        $booking1Id = $b1->json('data.booking_id');

        // User 2 juga terlanjur ajukan pending di Sesi G (13:20 - 14:20) sebelum admin approve
        Sanctum::actingAs($user2);
        $b2 = $this->postJson('/api/bookings', array_merge($basePayload, [
            'borrower_name' => 'Peminjam Dua',
            'email' => 'user2@kampus.test',
            'start_time' => '13:20',
            'end_time' => '14:20',
        ]))->assertStatus(201);
        $booking2Id = $b2->json('data.booking_id');

        // Admin FIP approve booking User 1
        Sanctum::actingAs($adminFip);
        $this->patchJson("/api/bookings/{$booking1Id}/status", ['status' => 'approved'])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        // Admin FIP tidak boleh ikut approve booking bentrok User 2
        $this->patchJson("/api/bookings/{$booking2Id}/status", ['status' => 'approved'])
            ->assertStatus(422);

        // Endpoint availability mengembalikan slot 12:30 - 15:20
        $this->getJson("/api/bookings/availability?room_ids[]={$room->room_id}&start_date=2026-12-15&end_date=2026-12-15")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.start_time', '12:30')
            ->assertJsonPath('data.0.end_time', '15:20');

        // User 2 mencoba booking jam yang sama atau bertabrakan (14:30 - 16:20) -> ditolak 422
        Sanctum::actingAs($user2);
        $this->postJson('/api/bookings', array_merge($basePayload, [
            'borrower_name' => 'Peminjam Dua',
            'email' => 'user2@kampus.test',
            'start_time' => '12:30',
            'end_time' => '15:20',
        ]))->assertStatus(422);

        $this->postJson('/api/bookings', array_merge($basePayload, [
            'borrower_name' => 'Peminjam Dua',
            'email' => 'user2@kampus.test',
            'start_time' => '14:30',
            'end_time' => '16:20',
        ]))->assertStatus(422);

        // User 2 booking di sesi yang tidak bertabrakan (Sesi I-J: 15:30 - 17:20) -> berhasil 201
        $this->postJson('/api/bookings', array_merge($basePayload, [
            'borrower_name' => 'Peminjam Dua',
            'email' => 'user2@kampus.test',
            'start_time' => '15:30',
            'end_time' => '17:20',
        ]))->assertStatus(201);
    }

    public function test_api_user_endpoint_and_role_middleware_work(): void
    {
        $this->seedAll();

        $this->getJson('/api/user')->assertStatus(401);

        $adminFtk = User::where('email', 'admin.ftk@kampus.test')->firstOrFail();
        $this->assertTrue($adminFtk->hasRole('admin_fakultas'));
        $this->assertFalse($adminFtk->hasRole('rektorat'));

        Sanctum::actingAs($adminFtk);

        $this->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('email', 'admin.ftk@kampus.test')
            ->assertJsonPath('role', 'admin_fakultas');

        $this->postJson('/api/faculties', [
            'name' => 'Fakultas Ditolak',
            'code' => 'FD',
            'building' => 'Gedung FD',
        ])->assertStatus(403);
    }
}
