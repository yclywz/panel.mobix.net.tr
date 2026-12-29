<?php

namespace App\Models\Mx;

use Illuminate\Database\Eloquent\Model;

class MxServer extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mx_server';
    protected $fillable = [
        'name',
        'ip',
        'port',
        'token',
    ];
}
