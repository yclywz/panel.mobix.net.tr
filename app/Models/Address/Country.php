<?php

namespace App\Models\Address;

use Illuminate\Database\Eloquent\Model;

class Country extends Model
{
    protected $connection = 'mysql';
    protected $table = 'address_countries';
    protected $fillable = [
        'id',
        'iso3',
        'numeric_code',
        'iso2',
        'phonecode',
        'capital',
        'currency',
        'currency_name',
        'currency_symbol',
        'tld',
        'native',
        'region',
        'inputmask',
        'region_id',
        'subregion',
        'subregion_id',
        'nationality',
        'timezones',
        'translations',
        'latitude',
        'longitude',
        'emoji',
        'statu',
        'statu',
        'orderby',
        'prodecer_count',
        'seller_count',
        'seller_count',
    ];
}
