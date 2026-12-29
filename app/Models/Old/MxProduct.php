<?php

namespace App\Models\Old;

use Illuminate\Database\Eloquent\Model;

class MxProduct extends Model
{
    protected $connection = 'mobix';
    protected $table = 'product';
    protected $fillable = [
        "tenant_id",
        "mx_id",
        "prodecer_id",
        "category_id",
        "category_sub_id",
        "name",
        "search_key",
        "folder",
        "code",
        "slogan",
        "lower_price",
        "price",
        "currency",
        "season",
        "slug",
        "title",
        "description",
        "keyword",
        "showcase",
        "bestseller",
        "news",
        "news_date",
        "explanation",
        "private",
        "image_count",
        "delete_image_count",
        "stock_status",
        "view_count"
    ];

    public function images(){
        return $this->hasMany(MxProductImage::class,'product_id');
    }
}
