<?php

namespace App\Models\Mobix;

use App\Models\Address\City;
use App\Models\Address\Country;
use App\Models\Address\Town;
use App\Models\Seller\SellerProdecer;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MobixProdecer extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_prodecer';
    protected $fillable = [
        'user_id',
        'customer_id',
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
        'instagram',
        'facebook',
        'product_site_1',
        'product_site_2',
        'logo',
        'map_x',
        'map_y',
        'seller_count',
        'product_count',
        'special_product_count',
        'statu',
        'is_premium',
        'is_sponsor',
        'country_name',
        'city_name',
        'town_name',
    ];

    protected $appends = ['src'];

    public function country()
    {
        return $this->hasOne(Country::class,'id','country_id');
    }
    public function city()
    {
        return $this->hasOne(City::class,'id','city_id');
    }
    public function town()
    {
        return $this->hasOne(Town::class,'id','town_id');
    }

    public function src(): Attribute {
        return Attribute::make(get: function() {
            return config('app.mx_cdn') .  "{$this->folder}/{$this->logo}";
        });
    }
}
