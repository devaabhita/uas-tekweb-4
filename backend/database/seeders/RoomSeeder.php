<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Faculty;
use App\Models\Room;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class RoomSeeder extends Seeder
{
    public function run(): void
    {
        $cat = Category::pluck('category_id', 'category');

        $template = [
            ['Laboratorium', 'Laboratorium Komputer', 40, 2, 'praktikum', 'Komputer, AC, Wi-Fi, Proyektor'],
            ['Ruang Kelas', 'Ruang Kelas 101', 50, 1, 'klasikal', 'Proyektor, AC, Papan tulis, Wi-Fi'],
            ['Ruang Rapat', 'Ruang Rapat', 20, 3, 'diskusi', 'Layar presentasi, Whiteboard, AC, Wi-Fi'],
            ['Aula', 'Aula', 200, 1, 'teater', 'Sound system, Panggung, Proyektor, AC'],
        ];

        $unavailableRooms = [
            'Aula FIP',
            'Laboratorium Komputer FTK',
        ];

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