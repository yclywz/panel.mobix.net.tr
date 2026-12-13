<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use App\Support\MobixPermissionCache;

class MobixUser extends Authenticatable
{
    use Notifiable;

    protected $connection = 'mysql';
    protected $table = 'mobix_users';

    protected $fillable = [
        'name',
        'email',
        'username',
        'password',
        'permission_id',
        'status',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'status' => 'boolean',
        ];
    }

    public function permission(): BelongsTo
    {
        return $this->belongsTo(MobixPermission::class, 'permission_id');
    }

    public function hasPanelPermission(string $key, string $action = 'list'): bool
    {
        $role = app(MobixPermissionCache::class)->role(
            $this->permission_id ? (int) $this->permission_id : null
        );

        if (!$role) {
            return false;
        }
        if ($role['slug'] === 'admin' && $role['is_system']) {
            return true;
        }

        return (bool) ($role['permissions'][$key][$action] ?? false);
    }
}
