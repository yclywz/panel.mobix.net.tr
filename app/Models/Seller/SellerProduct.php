<?php

namespace App\Models\Seller;

use App\Models\Mobix\MobixSeller;
use Illuminate\Database\Eloquent\Model;

class SellerProduct extends Model
{
    protected $connection = 'mysql';
    protected $table = 'seller_product';
    protected $fillable = [
        'tenant_id',
        'mx_id',
        'prodecer_id',
        'category_id',
        'category_sub_id
        'name',
        'search_key',
        ''
    ];

    public function config()
    {
        return $this->hasOne(SellerConfig::class,'id','tenant_id');
    }
}
