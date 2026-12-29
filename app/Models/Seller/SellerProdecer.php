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
        'country_id',
        'city_id',
        'town_id',
        'folder',
        'name',
        'search_key',
        'company',
        'title',
        'tax_office',
        'tax_number',
        'address',
        'phone_country_id',
        'phone_code',
        'phone',
        'whatsapp_country_id',
        'whatsapp_code',
        'whatsapp',
        'email',
        'web',
        'logo',
        'map_x',
        'map_y',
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
