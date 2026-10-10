<?php

namespace App\Models\Mobix;

use App\Models\Address\City;
use App\Models\Address\Country;
use App\Models\Address\Town;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;

class MobixSeller extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_seller';
    protected $fillable = [
        'user_id',
        'customer_id',
        'country_id',
        'city_id',
        'town_id',
        'country_name',
        'city_name',
        'town_name',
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
        'logo',
        'map_x',
        'map_y',
        'instagram',
        'facebook',
        'prodecer_count',
        'product_count',
        'seller_count',
        'special_product_count',
        'status',
    ];

    protected $appends = ['src','cdn'];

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
            return "/storage/seller/{$this->logo}";
        });
    }
    public function cdn(): Attribute {
        return Attribute::make(get: function() {
            return "https://cdn.mobixsys.com/seller/{$this->logo}";
        });
    }
}
