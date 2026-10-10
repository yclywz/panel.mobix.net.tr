<?php

namespace App\Models\Mx;

use Illuminate\Database\Eloquent\Model;

class ExchangeRate extends Model
{
    protected $connection = 'mysql';
    protected $table = 'exchange_rate';
    protected $fillable = [
        'currency_type',
        'type',
        'symbol',
        'currency_statement',
        'style',
        'buying',
        'sales',
        'statu',
        'sort',
    ];
}
