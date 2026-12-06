<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    // HasApiTokens wajib ada agar bisa memanggil createToken() (Sanctum)
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'faculty_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed', // otomatis di-hash saat disimpan
        ];
    }

    // Akun ini milik satu fakultas (null jika role = rektorat)
    public function faculty()
    {
        return $this->belongsTo(Faculty::class, 'faculty_id', 'faculty_id');
    }

    public function isRektorat(): bool
    {
        return $this->role === 'rektorat';
    }

    public function isAdmin(): bool
    {
        return in_array($this->role, ['rektorat', 'admin_fakultas'], true);
    }

    public function isUser(): bool
    {
        return $this->role === 'user';
    }

    public function bookings()
    {
        return $this->hasMany(Booking::class, 'user_id', 'id');
    }
}