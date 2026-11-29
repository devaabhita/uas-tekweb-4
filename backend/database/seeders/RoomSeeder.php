<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Faculty;
use App\Models\Room;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class RoomSeeder extends Seeder
{
    // Harus dijalankan setelah FacultySeeder dan CategorySeeder
    public function run(): void
    {
        // ['Laboratorium' => 1, 'Ruang Kelas' => 2, ...]
        $cat = Category::pluck('category_id', 'category');

        // [kategori, nama dasar, kapasitas, status]
        $template = [
            ['Laboratorium', 'Laboratorium Komputer', 40, 'tersedia'],
            ['Ruang Kelas', 'Ruang Kelas 101', 50, 'tersedia'],
            ['Ruang Rapat', 'Ruang Rapat', 20, 'tersedia'],
            ['Aula', 'Aula', 200, 'tersedia'],
        ];

        // Setiap fakultas mendapat 4 ruangan (satu per kategori)
        foreach (Faculty::all() as $faculty) {
            foreach ($template as [$kategori, $nama, $capacity, $status]) {
                $name = $nama . ' ' . $faculty->code;

                Room::create([
                    'faculty_id' => $faculty->faculty_id,
                    'category_id' => $cat[$kategori],
                    'name' => $name,
                    'slug' => Str::slug($name),
                    'description' => $nama . ' di ' . $faculty->building . '.',
                    'capacity' => $capacity,
                    'status' => $status,
                    'img' => null,
                ]);
            }
        }
    }
}