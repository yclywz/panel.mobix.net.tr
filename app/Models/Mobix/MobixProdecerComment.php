<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Model;

class MobixProdecerComment extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_prodecer_comment';
    protected $fillable = [
        'prodecer_id',
        'seller_id',
        'comment',
        'rating',
        'status',
    ];
}
