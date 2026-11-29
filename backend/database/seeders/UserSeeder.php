<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        // Akun admin pengelola ruangan (password di-hash otomatis oleh cast pada model User)
        User::create([
            'name' => 'Admin',
            'email' => 'admin@kampus.test',
            'password' => 'password123',
        ]);
    }
}