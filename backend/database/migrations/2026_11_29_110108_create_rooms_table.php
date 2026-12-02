<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Tabel ruangan. Harus dibuat SETELAH tabel categories (ada foreign key).
    public function up(): void
    {
        Schema::create('rooms', function (Blueprint $table) {
            $table->id('room_id');
            $table->foreignId('category_id')
                  ->constrained('categories', 'category_id')
                  ->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->unsignedInteger('capacity')->default(0);
            $table->integer('floor')->default(1);
            $table->string('layout_type', 50)->default('klasikal');
            $table->text('facilities')->nullable();
            // status ketersediaan: 'available' | 'unavailable'
            $table->string('status', 20)->default('available');
            $table->string('img')->nullable(); // path di storage/app/public/rooms
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rooms');
    }
};