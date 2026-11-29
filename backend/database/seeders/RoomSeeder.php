<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Room;
use Illuminate\Database\Seeder;

class RoomSeeder extends Seeder
{
    public function run(): void
    {
        // ['Laboratorium' => 1, 'Ruang Kelas' => 2, ...]
        $cat = Category::pluck('category_id', 'category');

        $rooms = [
            ['Laboratorium', 'Lab Komputer 1', 'lab-komputer-1', 'Laboratorium dengan 40 unit komputer dan AC.', 40, 'tersedia'],
            ['Laboratorium', 'Lab Jaringan', 'lab-jaringan', 'Laboratorium jaringan komputer dengan perangkat router dan switch.', 30, 'tersedia'],
            ['Ruang Kelas', 'Ruang Kelas A101', 'ruang-kelas-a101', 'Ruang kelas dengan proyektor dan papan tulis.', 50, 'tersedia'],
            ['Ruang Kelas', 'Ruang Kelas A102', 'ruang-kelas-a102', 'Ruang kelas dengan proyektor dan papan tulis.', 45, 'tidak_tersedia'],
            ['Ruang Rapat', 'Ruang Rapat Dekanat', 'ruang-rapat-dekanat', 'Ruang rapat tertutup dengan meja oval dan layar TV.', 20, 'tersedia'],
            ['Ruang Rapat', 'Ruang Rapat Jurusan', 'ruang-rapat-jurusan', 'Ruang rapat jurusan dengan whiteboard.', 15, 'tersedia'],
            ['Aula', 'Aula Gedung Kuliah Umum', 'aula-gedung-kuliah-umum', 'Aula besar untuk seminar, wisuda, dan acara kampus.', 300, 'tersedia'],
            ['Aula', 'Aula Serbaguna', 'aula-serbaguna', 'Aula serbaguna dengan sound system dan panggung.', 150, 'tersedia'],
        ];

        foreach ($rooms as [$kategori, $name, $slug, $description, $capacity, $status]) {
            Room::create([
                'category_id' => $cat[$kategori],
                'name' => $name,
                'slug' => $slug,
                'description' => $description,
                'capacity' => $capacity,
                'status' => $status,
                'img' => null,
            ]);
        }
    }
}