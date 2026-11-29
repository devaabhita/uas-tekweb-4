<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Urutan penting: CategorySeeder harus sebelum RoomSeeder (foreign key)
        $this->call([
            UserSeeder::class,
            CategorySeeder::class,
            RoomSeeder::class,
        ]);
    }
}