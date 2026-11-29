<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use Illuminate\Support\Facades\Route;

// ===== BE-1: Auth & Kategori =====
// Login publik, dibatasi 10 percobaan per menit agar tidak bisa ditebak-tebak
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::get('/categories', [CategoryController::class, 'index']);

Route::middleware('auth:sanctum')->group(function () {
    // Tabel users hanya berisi akun admin, jadi pendaftaran akun baru
    // hanya boleh dilakukan oleh admin yang sudah login.
    // Akun admin pertama dibuat lewat UserSeeder.
    Route::post('/register', [AuthController::class, 'register']);
    Route::get('/profile', [AuthController::class, 'profile']);
    Route::post('/logout', [AuthController::class, 'logout']);
});

// ===== BE-2: route rooms (RoomController) ditambahkan di bawah ini =====