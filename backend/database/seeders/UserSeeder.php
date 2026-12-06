<?php

namespace Database\Seeders;

use App\Models\Faculty;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    // Harus dijalankan setelah FacultySeeder (butuh faculty_id)
    public function run(): void
    {
        // 1 akun Rektorat (akses penuh, tidak terikat fakultas)
        User::create([
            'name' => 'Admin Rektorat',
            'email' => 'rektorat@kampus.test',
            'password' => 'password123', // di-hash otomatis oleh cast pada model User
            'role' => 'rektorat',
            'faculty_id' => null,
        ]);

        // 1 akun user biasa (peminjam: lihat katalog & ajukan booking)
        User::create([
            'name' => 'User Peminjam',
            'email' => 'user@kampus.test',
            'password' => 'password123',
            'role' => 'user',
            'faculty_id' => null,
        ]);

        // 1 akun admin untuk setiap fakultas, mis. admin.fip@kampus.test
        foreach (Faculty::all() as $faculty) {
            User::create([
                'name' => 'Admin ' . $faculty->code,
                'email' => 'admin.' . strtolower($faculty->code) . '@kampus.test',
                'password' => 'password123',
                'role' => 'admin_fakultas',
                'faculty_id' => $faculty->faculty_id,
            ]);
        }
    }
}