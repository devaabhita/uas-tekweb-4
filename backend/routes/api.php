<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\FacultyController;
use Illuminate\Support\Facades\Route;

// ===== BE-1: Auth, Fakultas & Kategori =====

// Publik. Login dibatasi 10 percobaan per menit.
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::get('/categories', [CategoryController::class, 'index']);
Route::apiResource('faculties', FacultyController::class)->only(['index', 'show']);

// Butuh token. Pengecekan role Rektorat dilakukan di dalam FacultyController.
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/profile', [AuthController::class, 'profile']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::apiResource('faculties', FacultyController::class)->only(['store', 'update', 'destroy']);
});

// ===== BE-2: route rooms (RoomController) ditambahkan di bawah ini =====