<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Menambah role dan faculty_id ke tabel users bawaan Laravel.
    // faculty_id kosong (null) untuk role 'rektorat'.
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 20)->default('admin_fakultas')->after('password'); // rektorat | admin_fakultas
            $table->foreignId('faculty_id')
                  ->nullable()
                  ->after('role')
                  ->constrained('faculties', 'faculty_id')
                  ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['faculty_id']);
            $table->dropColumn(['faculty_id', 'role']);
        });
    }
};