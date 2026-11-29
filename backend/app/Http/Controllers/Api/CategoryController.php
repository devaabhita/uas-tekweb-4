<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;

class CategoryController extends Controller
{
    // GET /api/categories (publik)
    // Mengembalikan array: [{ "category_id": 1, "category": "Laboratorium" }, ...]
    public function index()
    {
        return response()->json(
            Category::select('category_id', 'category')->orderBy('category_id')->get()
        );
    }
}