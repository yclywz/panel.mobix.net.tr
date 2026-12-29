<?php

namespace App\Models\Old;

use Illuminate\Database\Eloquent\Model;

class MxProductImage extends Model
{
    protected $connection = 'mobix';
    protected $table = 'product_image';
    protected $fillable = [
        "tenant_id",
        "mx_id",
        "product_id",
        "mx_product_image_id",
        "folder",
        "code",
        "src",
        "orjinal",
        "sort",
        "private",
        "special",
        'partition_key',
    ];
}
