<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Model;

class MobixProductColor extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_product_color';
    protected $fillable = [
        'json'
    ];

    protected $casts = [
        'json' => 'array'
    ];
}
