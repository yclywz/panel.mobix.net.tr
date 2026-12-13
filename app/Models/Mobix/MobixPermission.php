<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MobixPermission extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_permissions';

    protected $fillable = [
        'name',
        'slug',
        'permissions',
        'is_system',
    ];

    protected function casts(): array
    {
        return [
            'permissions' => 'array',
            'is_system' => 'boolean',
        ];
    }

    public function users(): HasMany
    {
        return $this->hasMany(MobixUser::class, 'permission_id');
    }
}
