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

        // [kategori, nama dasar, kapasitas, lantai, layout_type, facilities (dipisah koma)]
        $template = [
            ['Laboratorium', 'Laboratorium Komputer', 40, 2, 'praktikum', 'Komputer, AC, Wi-Fi, Proyektor'],
            ['Ruang Kelas', 'Ruang Kelas 101', 50, 1, 'klasikal', 'Proyektor, AC, Papan tulis, Wi-Fi'],
            ['Ruang Rapat', 'Ruang Rapat', 20, 3, 'diskusi', 'Layar presentasi, Whiteboard, AC, Wi-Fi'],
            ['Aula', 'Aula', 200, 1, 'teater', 'Sound system, Panggung, Proyektor, AC'],
        ];

        // 2 ruangan diset 'unavailable' untuk bahan tes fitur rekomendasi AI
        $unavailableRooms = [
            'Aula FIP',
            'Laboratorium Komputer FTK',
        ];

        // Setiap fakultas mendapat 4 ruangan (satu per kategori)
        foreach (Faculty::all() as $faculty) {
            foreach ($template as [$kategori, $nama, $capacity, $floor, $layoutType, $facilities]) {
                $name = $nama . ' ' . $faculty->code;
                $status = in_array($name, $unavailableRooms, true) ? 'unavailable' : 'available';

                Room::create([
                    'faculty_id' => $faculty->faculty_id,
                    'category_id' => $cat[$kategori],
                    'name' => $name,
                    'slug' => Str::slug($name),
                    'description' => $nama . ' di ' . $faculty->building . '.',
                    'capacity' => $capacity,
                    'floor' => $floor,
                    'layout_type' => $layoutType,
                    'facilities' => $facilities,
                    'status' => $status,
                    'img' => null,
                ]);
            }
        }
    }
}