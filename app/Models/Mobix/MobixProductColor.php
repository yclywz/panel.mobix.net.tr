<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;

class MobixProductColor extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_product_color';
    protected $fillable = [
        'code',
        'product_count',
    ];


    public function translation(): HasOne
    {
        return $this->hasOne(MobixProductColorTranslation::class, 'color_id', 'id')
            ->where('locale', 'tr');
    }

    public function getNameAttribute(): ?string
    {
        return $this->translation->name;
    }
}
