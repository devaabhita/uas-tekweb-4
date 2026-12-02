<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Room;
use Illuminate\Http\JsonResponse;

class RoomController extends Controller
{
    // GET /api/rooms (publik)
    public function index(): JsonResponse
    {
        return response()->json(
            Room::with(['faculty', 'category'])->orderBy('room_id')->get()
        );
    }

    // GET /api/rooms/{room} (publik)
    public function show(Room $room): JsonResponse
    {
        return response()->json($room->load(['faculty', 'category']));
    }
}
