<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Setiap ruangan milik satu fakultas/gedung.
    // Jalankan dengan migrate:fresh --seed (kolom ini wajib diisi, tidak boleh kosong).
    public function up(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->foreignId('faculty_id')
                  ->after('room_id')
                  ->constrained('faculties', 'faculty_id')
                  ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->dropForeign(['faculty_id']);
            $table->dropColumn('faculty_id');
        });
    }
};