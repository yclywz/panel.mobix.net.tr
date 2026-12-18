<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Model;

class MobixProductColorTranslation extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_product_color_translation';

    protected $fillable = [
        'color_id',
        'locale',
        'name',
        'search_name',
    ];
}
