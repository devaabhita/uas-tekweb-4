<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Faculty;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class FacultyController extends Controller
{
    // GET /api/faculties (publik)
    // [{ "faculty_id": 1, "name": "...", "code": "FIP", "building": "Gedung FIP" }, ...]
    public function index()
    {
        return response()->json(Faculty::orderBy('faculty_id')->get());
    }

    // GET /api/faculties/{faculty} (publik)
    public function show(Faculty $faculty)
    {
        return response()->json($faculty);
    }

    // POST /api/faculties (khusus Rektorat)
    public function store(Request $request)
    {
        $this->hanyaRektorat($request);

        $validated = $request->validate([
            'name' => 'required|string|max:150|unique:faculties,name',
            'code' => 'required|string|max:20|unique:faculties,code',
            'building' => 'required|string|max:150',
        ]);

        $faculty = Faculty::create($validated);

        return response()->json([
            'message' => 'Fakultas berhasil ditambahkan',
            'data' => $faculty,
        ], 201);
    }

    // PUT /api/faculties/{faculty} (khusus Rektorat)
    public function update(Request $request, Faculty $faculty)
    {
        $this->hanyaRektorat($request);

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
            'data' => $faculty,
        ]);
    }

    // DELETE /api/faculties/{faculty} (khusus Rektorat)
    public function destroy(Request $request, Faculty $faculty)
    {
        $this->hanyaRektorat($request);

        // Cegah hapus fakultas yang masih punya ruangan atau akun admin
        if ($faculty->rooms()->exists() || $faculty->users()->exists()) {
            return response()->json([
                'message' => 'Fakultas tidak bisa dihapus karena masih memiliki ruangan atau akun admin.',
            ], 409);
        }

        $faculty->delete();

        return response()->json(['message' => 'Fakultas berhasil dihapus']);
    }

    // Tolak dengan 403 jika yang login bukan Rektorat
    private function hanyaRektorat(Request $request): void
    {
        abort_unless(
            $request->user()->isRektorat(),
            403,
            'Hanya Rektorat yang boleh mengelola data fakultas.'
        );
    }
}