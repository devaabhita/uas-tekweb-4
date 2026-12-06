<?php

namespace Database\Seeders;

use App\Models\Faculty;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        User::create([
            'name' => 'Admin Rektorat',
            'email' => 'rektorat@kampus.test',
            'password' => 'password123',
            'role' => 'rektorat',
            'faculty_id' => null,
        ]);

        User::create([
            'name' => 'User Peminjam',
            'email' => 'user@kampus.test',
            'password' => 'password123',
            'role' => 'user',
            'faculty_id' => null,
        ]);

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