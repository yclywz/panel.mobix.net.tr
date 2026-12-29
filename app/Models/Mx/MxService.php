<?php

namespace App\Models\Mx;

use App\Models\Mobix\MobixSeller;
use Illuminate\Database\Eloquent\Model;

class MxService extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mx_service';
    protected $fillable = [

    ];

    public function seller()
    {
        return $this->belongsTo(MobixSeller::class, 'parent_id', 'id');
    }
}
