<?php

namespace App\Models;

use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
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
            'password' => 'hashed',
            'role' => UserRole::class,
        ];
    }

    public function faculty()
    {
        return $this->belongsTo(Faculty::class, 'faculty_id', 'faculty_id');
    }

    public function hasRole(UserRole|string ...$roles): bool
    {
        $currentRole = $this->role instanceof UserRole ? $this->role->value : $this->role;
        $allowedRoles = array_map(
            fn (UserRole|string $role) => $role instanceof UserRole ? $role->value : $role,
            $roles,
        );

        return in_array($currentRole, $allowedRoles, true);
    }

    public function isRektorat(): bool
    {
        return $this->hasRole(UserRole::Rektorat);
    }

    public function isAdmin(): bool
    {
        return $this->hasRole(UserRole::Rektorat, UserRole::AdminFakultas);
    }

    public function isUser(): bool
    {
        return $this->hasRole(UserRole::User);
    }

    public function bookings()
    {
        return $this->hasMany(Booking::class, 'user_id', 'id');
    }
}