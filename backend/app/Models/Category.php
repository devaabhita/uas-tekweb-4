<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Category extends Model
{
    protected $primaryKey = 'category_id';

    protected $fillable = ['category'];

    // Satu kategori memiliki banyak ruangan
    public function rooms()
    {
        return $this->hasMany(Room::class, 'category_id', 'category_id');
    }
}