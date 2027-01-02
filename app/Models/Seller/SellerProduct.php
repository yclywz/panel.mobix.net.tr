<?php

namespace App\Models\Seller;

use App\Models\Mobix\MobixSeller;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SellerProduct extends Model
{
    protected $connection = 'mysql';
    protected $table = 'seller_product';
    protected $fillable = [
        'tenant_id',
        'mx_id',
        'seller_prodecer_id',
        'mobix_prodecer_id',
        'category_id',
        'category_sub_id',
        'name',
        'search_key',
        'code',
        'folder',
        'slogan',
        'lower_price',
        'price',
        'currency',
        'season',
        'slug',
        'title',
        'description',
        'keyword',
        'showcase',
        'bestseller',
        'news',
        'news_date',
        'explanation',
        'special',
        'image_count',
        'delete_image_count',
        'stock_status',
        'view_count',
        'statu',
        'status_note',
        'stock_quantity',
        'shipping_weight',
        'shipping_length',
        'shipping_width',
        'shipping_height',
    ];

    public function prodecer(): BelongsTo
    {
        return $this->belongsTo(SellerProdecer::class, 'seller_prodecer_id', 'id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(SellerProductImage::class, 'product_id', 'id');
    }
}
