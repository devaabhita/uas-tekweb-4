<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        DB::table('categories')->insert([
            ['category' => 'Laboratorium', 'created_at' => now(), 'updated_at' => now()],
            ['category' => 'Ruang Kelas', 'created_at' => now(), 'updated_at' => now()],
            ['category' => 'Ruang Rapat', 'created_at' => now(), 'updated_at' => now()],
            ['category' => 'Aula', 'created_at' => now(), 'updated_at' => now()],
        ]);
    }
}