<?php

namespace App\Models\Address;

use Illuminate\Database\Eloquent\Model;

class City extends Model
{
    protected $connection = 'mysql';
    protected $table = 'address_citys';
    protected $fillable = [

    ];
}
