<?php

namespace App\Models\Mobix;

use App\Models\Seller\SellerConfig;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MobixProduct extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_product';
    protected $fillable = [
        'old_id',
        'prodecer_id',
        'category_id',
        'category_json',
        'name',
        'search_key',
        'code',
        'slogan',
        'lower_price',
        'price',
        'season',
        'slug',
        'title',
        'description',
        'keyword',
        'explanation',
        'color',
        'color_json',
        'variant',
        'seller_count',
        'image_count',
    ];

    /*protected $attributes = [
        'image_status' => 'pending',
    ];*/

    protected $appends = ['min_image1','min_image2'];

    public function minImage1(): Attribute
    {
        return Attribute::make(
            get: fn() => $this->minImageUrl($this->image->get(0))
        );
    }

    public function minImage2(): Attribute
    {
        return Attribute::make(
            get: fn() => $this->minImageUrl($this->image->get(1))
        );
    }

    protected function minImageUrl($image): ?string
    {
        return $image
            ? url('/storage/' . $image->folder . 'min-' . $image->src)
            : null;
    }

    protected $casts = [
        'color' => 'array'
    ];

    public function prodecer(){
        return $this->hasOne(MobixProdecer::class,'id','prodecer_id');
    }
    public function image() {
        return $this->hasMany(MobixProductImage::class, 'product_id', 'id')
            ->orderBy('sort')->orderBy('id')
            ->limit(2);
    }

// Detayda: tüm resimler
    public function images() {
        return $this->hasMany(MobixProductImage::class, 'product_id', 'id')
            ->orderBy('sort')->orderBy('id');
    }


    public function category()
    {
        return $this->hasOne(MobixCategory::class,'id','category_id');
    }
    public function category_sub()
    {
        return $this->hasOne(MobixCategory::class,'id','category_sub_id');
    }
}
