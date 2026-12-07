<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\FacultyResource;
use App\Models\Faculty;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class FacultyController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(
            FacultyResource::collection(Faculty::orderBy('faculty_id')->get())
        );
    }

    public function show(Faculty $faculty): JsonResponse
    {
        return response()->json(new FacultyResource($faculty));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeRektorat($request);

        $validated = $request->validate([
            'name' => 'required|string|max:150|unique:faculties,name',
            'code' => 'required|string|max:20|unique:faculties,code',
            'building' => 'required|string|max:150',
        ]);

        $faculty = Faculty::create($validated);

        return response()->json([
            'message' => 'Fakultas berhasil ditambahkan',
            'data' => new FacultyResource($faculty),
        ], 201);
    }

    public function update(Request $request, Faculty $faculty): JsonResponse
    {
        $this->authorizeRektorat($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150',
                Rule::unique('faculties', 'name')->ignore($faculty->faculty_id, 'faculty_id')],
            'code' => ['required', 'string', 'max:20',
                Rule::unique('faculties', 'code')->ignore($faculty->faculty_id, 'faculty_id')],
            'building' => 'required|string|max:150',
        ]);

        $faculty->update($validated);

        return response()->json([
            'message' => 'Fakultas berhasil diperbarui',
            'data' => new FacultyResource($faculty),
        ]);
    }

    public function destroy(Request $request, Faculty $faculty): JsonResponse
    {
        $this->authorizeRektorat($request);

        if ($faculty->rooms()->exists() || $faculty->users()->exists()) {
            return response()->json([
                'message' => 'Fakultas tidak bisa dihapus karena masih memiliki ruangan atau akun admin.',
            ], 409);
        }

        $faculty->delete();

        return response()->json(['message' => 'Fakultas berhasil dihapus']);
    }

    private function authorizeRektorat(Request $request): void
    {
        abort_unless(
            $request->user()->isRektorat(),
            403,
            'Hanya Rektorat yang boleh mengelola data fakultas.'
        );
    }
}