<?php

namespace App\Enums;

enum UserRole: string
{
    case Rektorat = 'rektorat';
    case AdminFakultas = 'admin_fakultas';
    case User = 'user';
}
