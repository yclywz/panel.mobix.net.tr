<?php

namespace App\Models\Mx;

use App\Models\Mobix\MobixSeller;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TenantSellerProduct extends Model
{
    protected $connection = 'mysql';
    protected $table = 'tenant_seller_product';
    protected $fillable = [
        'tenant_id',
        'seller_product_id',
        'product_id',
        'seller_id'
    ];

    public function seller()
    {
        return $this->hasOne(MobixSeller::class,'id','seller_id');
    }
}
