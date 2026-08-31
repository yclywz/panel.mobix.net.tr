<?php

namespace App\Models\Mysql;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EskiProduct extends Model
{
    protected $connection = 'mysql';
    protected $table = 'product';
    protected $fillable = [

    ];

    public function images(): HasMany
    {
        return $this->hasMany(EskiProductImage::class,'product_id','id');
    }

    public function category()
    {
        return $this->hasOne(EskiCategory::class,'id','category_id');
    }
    public function category_sub()
    {
        return $this->hasOne(EskiCategory::class,'id','category_sub_id');
    }
}
