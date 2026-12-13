<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

class MobixPermissionCache
{
    private const VERSION_KEY = 'mobix-permissions:catalog-version';

    public function role(?int $roleId): ?array
    {
        if (!$roleId) {
            return null;
        }

        try {
            $cache = Cache::store('mobix_permissions');
            $version = $this->version($cache);
            $catalogVersion = $this->catalogVersion();

            return $cache->remember(
                "role:{$version}:catalog:{$catalogVersion}:{$roleId}",
                now()->addMinutes(10),
                fn () => $this->loadRole($roleId)
            );
        } catch (Throwable) {
            return $this->loadRole($roleId);
        }
    }

    public function invalidateRole(int $roleId): void
    {
        try {
            $cache = Cache::store('mobix_permissions');
            $version = $this->version($cache);
            $catalogVersion = $this->catalogVersion();
            $cache->forget("role:{$version}:catalog:{$catalogVersion}:{$roleId}");
        } catch (Throwable) {
            // Permission checks fall back to MySQL when Redis is unavailable.
        }
    }

    private function catalogVersion(): string
    {
        $catalog = array_map(
            fn (array $item) => [
                'key' => $item['key'],
                'actions' => $item['actions'],
            ],
            app(MobixPermissionCatalog::class)->all()
        );

        return md5(json_encode($catalog, JSON_THROW_ON_ERROR));
    }

    private function version($cache): int
    {
        $cache->add(self::VERSION_KEY, 1);

        return max(1, (int) $cache->get(self::VERSION_KEY, 1));
    }

    private function loadRole(int $roleId): ?array
    {
        $role = DB::connection('mysql')->table('mobix_permissions')
            ->where('id', $roleId)
            ->first(['id', 'name', 'slug', 'permissions', 'is_system']);

        if (!$role) {
            return null;
        }

        $permissions = is_array($role->permissions)
            ? $role->permissions
            : (json_decode((string) $role->permissions, true) ?: []);
        $isSystemAdmin = $role->slug === 'admin' && (bool) $role->is_system;

        foreach (app(MobixPermissionCatalog::class)->all() as $item) {
            $permissions[$item['key']] ??= [];
            foreach ($item['actions'] as $action) {
                if ($isSystemAdmin || ($action['disabled'] ?? false)) {
                    $permissions[$item['key']][$action['key']] = true;
                } elseif (!array_key_exists($action['key'], $permissions[$item['key']])) {
                    $permissions[$item['key']][$action['key']] = (bool) ($action['default'] ?? ($action['key'] === 'list'));
                }
            }
        }

        return [
            'id' => (int) $role->id,
            'name' => $role->name,
            'slug' => $role->slug,
            'is_system' => (bool) $role->is_system,
            'permissions' => $permissions,
        ];
    }
}
