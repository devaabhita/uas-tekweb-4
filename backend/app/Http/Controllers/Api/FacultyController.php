<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Faculty;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class FacultyController extends Controller
{
    public function index()
    {
        return response()->json(Faculty::orderBy('faculty_id')->get());
    }

    public function show(Faculty $faculty)
    {
        return response()->json($faculty);
    }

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

    public function destroy(Request $request, Faculty $faculty)
    {
        $this->hanyaRektorat($request);

        if ($faculty->rooms()->exists() || $faculty->users()->exists()) {
            return response()->json([
                'message' => 'Fakultas tidak bisa dihapus karena masih memiliki ruangan atau akun admin.',
            ], 409);
        }

        $faculty->delete();

        return response()->json(['message' => 'Fakultas berhasil dihapus']);
    }
    
    private function hanyaRektorat(Request $request): void
    {
        abort_unless(
            $request->user()->isRektorat(),
            403,
            'Hanya Rektorat yang boleh mengelola data fakultas.'
        );
    }
}