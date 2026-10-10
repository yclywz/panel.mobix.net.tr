<?php

namespace App\Models\Seller;

use App\Models\Mobix\MobixProdecer;
use App\Models\Mobix\MobixSeller;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SellerProdecer extends Model
{
    protected $connection = 'mysql';
    protected $table = 'seller_prodecer';
    protected $fillable = [
        'tenant_id',
        'prodecer_id',
        'product_count',
        'special_product_count',
        'private',
        'sort',
    ];

    public function seller()
    {
        return $this->hasOne(MobixSeller::class , 'id','prodecer_id');
    }
}
