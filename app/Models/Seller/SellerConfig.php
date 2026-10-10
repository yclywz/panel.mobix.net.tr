<?php

namespace App\Models\Seller;

use App\Models\Mx\MxService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SellerConfig extends Model
{
    protected $connection = 'mysql';
    protected $table = 'seller_config';
    protected $fillable = [

    ];

    public function service()
    {
        return $this->hasOne(MxService::class,'id','tenant_id');
    }
}
