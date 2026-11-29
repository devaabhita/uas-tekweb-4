<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class FacultySeeder extends Seeder
{
    public function run(): void
    {
        // Data contoh: 8 fakultas dan 8 gedung. Ganti sesuai kebutuhan tim.
        $faculties = [
            ['Fakultas Ilmu Pendidikan', 'FIP', 'Gedung FIP'],
            ['Fakultas Bahasa dan Seni', 'FBS', 'Gedung FBS'],
            ['Fakultas Matematika dan Ilmu Pengetahuan Alam', 'FMIPA', 'Gedung FMIPA'],
            ['Fakultas Teknik dan Kejuruan', 'FTK', 'Gedung FTK'],
            ['Fakultas Olahraga dan Kesehatan', 'FOK', 'Gedung FOK'],
            ['Fakultas Ekonomi', 'FE', 'Gedung FE'],
            ['Fakultas Hukum dan Ilmu Sosial', 'FHIS', 'Gedung FHIS'],
            ['Fakultas Kedokteran', 'FK', 'Gedung FK'],
        ];

        foreach ($faculties as [$name, $code, $building]) {
            DB::table('faculties')->insert([
                'name' => $name,
                'code' => $code,
                'building' => $building,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}