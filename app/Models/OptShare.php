<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OptShare extends Model
{
    protected $connection = 'mysql';
    protected $table = 'opt_share';
    protected $fillable = [
        'opt_token_id',
        'share_user_id',
        'shared_user_id',
    ];
}
