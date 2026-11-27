<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MobixCategory extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_category';
    protected $fillable = [
        'old_id',
        'category_id',
        'names',
        'json',
        'icon',
        'product_count',
        'sort',
    ];

    protected $appends = ['name', 'slug'];

    protected $casts = [
        'json' => 'array'
    ];

    // Relationax
    public function children(): HasMany
    {
        return $this->hasMany(MobixCategory::class, 'category_id', 'id')->orderBy('sort','asc');
    }

    public function getNameAttribute()
    {
        return $this->json["tr"]['name'] ?? '';
    }

    public function getSlugAttribute()
    {
        return $this->json["tr"]['slug'] ?? '';
    }
}
