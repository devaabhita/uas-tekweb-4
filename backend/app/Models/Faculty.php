<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Faculty extends Model
{
    protected $primaryKey = 'faculty_id';

    protected $fillable = ['name', 'code', 'building'];

    public function users()
    {
        return $this->hasMany(User::class, 'faculty_id', 'faculty_id');
    }

    public function rooms()
    {
        return $this->hasMany(Room::class, 'faculty_id', 'faculty_id');
    }
}