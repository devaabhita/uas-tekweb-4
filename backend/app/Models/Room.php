<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Room extends Model
{
    protected $primaryKey = 'room_id';

    protected $fillable = [
        'faculty_id',
        'category_id',
        'name',
        'slug',
        'description',
        'capacity',
        'floor',
        'layout_type',
        'facilities',
        'status',
        'img',
    ];

    protected function casts(): array
    {
        return [
            'capacity' => 'integer',
            'floor' => 'integer',
        ];
    }

    // Setiap ruangan dimiliki oleh satu kategori
    public function category()
    {
        return $this->belongsTo(Category::class, 'category_id', 'category_id');
    }

    // Setiap ruangan berada di satu fakultas/gedung
    public function faculty()
    {
        return $this->belongsTo(Faculty::class, 'faculty_id', 'faculty_id');
    }
}