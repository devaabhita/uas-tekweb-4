<?php

use App\Http\Controllers\Api\AiController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\FacultyController;
use App\Http\Controllers\Api\RoomController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::get('/categories', [CategoryController::class, 'index']);
Route::apiResource('faculties', FacultyController::class)->only(['index', 'show']);
Route::apiResource('rooms', RoomController::class)->only(['index', 'show']);
Route::get('/bookings/availability', [BookingController::class, 'availability']);
Route::post('/ai/recommend-alternatives', [AiController::class, 'recommendAlternatives']);
Route::post('/ai/chat', [AiController::class, 'chat'])->middleware('throttle:30,1');
Route::post('/ai/chat-stream', [AiController::class, 'chatStream'])->middleware('throttle:30,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/profile', [AuthController::class, 'profile']);
    Route::get('/user', [AuthController::class, 'profile']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::apiResource('faculties', FacultyController::class)
        ->only(['store', 'update', 'destroy'])
        ->middleware('role:rektorat');

    Route::get('/bookings', [BookingController::class, 'index']);
    Route::post('/bookings', [BookingController::class, 'store']);
    Route::patch('/bookings/{booking}/status', [BookingController::class, 'updateStatus'])
        ->middleware('role:rektorat,admin_fakultas');

    Route::apiResource('rooms', RoomController::class)
        ->only(['store', 'update', 'destroy'])
        ->middleware('role:rektorat,admin_fakultas');
});