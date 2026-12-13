<?php

namespace App\Models;

use App\Enums\RoomStatus;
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
            'status' => RoomStatus::class,
        ];
    }

    public function category()
    {
        return $this->belongsTo(Category::class, 'category_id', 'category_id');
    }

    public function faculty()
    {
        return $this->belongsTo(Faculty::class, 'faculty_id', 'faculty_id');
    }

    public function bookings()
    {
        return $this->belongsToMany(Booking::class, 'booking_room', 'room_id', 'booking_id');
    }

    /**
     * Izinkan route model binding menggunakan room_id maupun slug SEO ruangan.
     */
    public function resolveRouteBinding($value, $field = null): ?self
    {
        if ($field !== null) {
            return $this->where($field, $value)->first();
        }

        if (ctype_digit((string) $value)) {
            return $this->where('room_id', (int) $value)->first();
        }

        return $this->where('slug', (string) $value)->first();
    }
}