<?php

namespace App\Models;

use App\Enums\BookingStatus;
use Illuminate\Database\Eloquent\Model;

class Booking extends Model
{
    protected $primaryKey = 'booking_id';

    protected $fillable = [
        'user_id',
        'booking_code',
        'borrower_name',
        'identity_number',
        'email',
        'phone',
        'unit',
        'activity_name',
        'start_date',
        'end_date',
        'start_time',
        'end_time',
        'participants',
        'notes',
        'status',
        'admin_note',
    ];

    protected function casts(): array
    {
        return [
            'participants' => 'integer',
            'status' => BookingStatus::class,
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id', 'id');
    }

    public function rooms()
    {
        return $this->belongsToMany(Room::class, 'booking_room', 'booking_id', 'room_id');
    }
}
