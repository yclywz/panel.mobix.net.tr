<?php

namespace App\Models\Mx;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MxSupportCategory extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mx_support_category';

    protected $fillable = [
        'name',
        'slug',
        'description',
        'icon',
        'color',
        'sort_order',
        'status',
    ];

    protected $casts = [
        'status' => 'boolean',
        'sort_order' => 'integer',
    ];

    public function supports(): HasMany
    {
        return $this->hasMany(MxSupport::class, 'category_id');
    }
}
