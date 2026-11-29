<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Urutan penting (foreign key):
        // Faculty & Category dulu, baru User dan Room yang merujuk ke keduanya
        $this->call([
            FacultySeeder::class,
            CategorySeeder::class,
            UserSeeder::class,
            RoomSeeder::class,
        ]);
    }
}