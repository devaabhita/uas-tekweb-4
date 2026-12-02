<?php

use App\Http\Controllers\Api\AiController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\FacultyController;
use App\Http\Controllers\Api\RoomController;
use Illuminate\Support\Facades\Route;

// ===== BE-1: Auth, Fakultas, Kategori & AI Recommendation =====

// Publik. Login dibatasi 10 percobaan per menit.
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::get('/categories', [CategoryController::class, 'index']);
Route::apiResource('faculties', FacultyController::class)->only(['index', 'show']);
Route::apiResource('rooms', RoomController::class)->only(['index', 'show']);
Route::post('/ai/recommend-alternatives', [AiController::class, 'recommendAlternatives']);

// Butuh token. Pengecekan role dilakukan di dalam masing-masing Controller.
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/profile', [AuthController::class, 'profile']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::apiResource('faculties', FacultyController::class)->only(['store', 'update', 'destroy']);

    // ===== BE-2: CRUD Ruangan terproteksi (admin_fakultas & rektorat) =====
    Route::apiResource('rooms', RoomController::class)->only(['store', 'update', 'destroy']);
});