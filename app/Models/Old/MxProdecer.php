<?php

namespace App\Models\Old;

use Illuminate\Database\Eloquent\Model;

class MxProdecer extends Model
{
    protected $connection = 'mobix';
    protected $table = 'prodecer';
    protected $fillable = [
        "tenant_id",
        "prodecer_id",
        'product_count',
        'special_product_count',
        'sort',
        'private'
    ];

    public function products(){
        return $this->hasMany(MxProduct::class,'prodecer_id','prodecer_id');
    }

    public function product(){
        return $this->hasMany(MxProduct::class,'prodecer_id','prodecer_id');
    }
}
