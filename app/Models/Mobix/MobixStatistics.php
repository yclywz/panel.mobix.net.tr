<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Model;

class MobixStatistics extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_statistics';
    protected $fillable = [
        'prodecer',
        'seller',
        'product',
        'product_count',
        'exchange_update',
    ];
}
