<?php

namespace App\Models\Address;

use Illuminate\Database\Eloquent\Model;

class Town extends Model
{
    protected $connection = 'mysql';
    protected $table = 'address_towns';
    protected $fillable = [

    ];
}
