<?php

namespace App\Models\Seller;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SellerProductImage extends Model
{
    protected $connection = 'mysql';
    protected $table = 'seller_product_image';
    protected $fillable = [
        'tenant_id',
        'product_id',
        'seller_prodecer_id',
        'mx_id',
        'mx_product_image_id',
        'folder',
        'code',
        'src',
        'orjinal',
        'sort',
        'private',
        'special',
        'version',
        'alt',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(SellerProduct::class, 'product_id', 'id');
    }
}
