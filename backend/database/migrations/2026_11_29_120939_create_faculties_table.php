<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Tabel fakultas beserta gedungnya (1 fakultas = 1 gedung)
    public function up(): void
    {
        Schema::create('faculties', function (Blueprint $table) {
            $table->id('faculty_id');
            $table->string('name', 150)->unique();
            $table->string('code', 20)->unique();   // singkatan, mis. FIP
            $table->string('building', 150);        // nama gedung fakultas
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('faculties');
    }
};