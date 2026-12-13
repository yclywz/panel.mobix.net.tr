<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;
use App\Support\MobixPermissionCatalog;
use App\Support\MobixPermissionCache;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $role = app(MobixPermissionCache::class)->role(
            $user?->permission_id ? (int) $user->permission_id : null
        );
        $catalog = app(MobixPermissionCatalog::class)->all();
        $permissions = $role['permissions'] ?? [];

        return array_merge(parent::share($request), [
            'auth' => [
                'id' => $user?->id,
                'name' => $user?->name,
                'email' => $user?->email,
                'user' => $user ? $user->only('id', 'name', 'email', 'username') : null,
                'permissions' => $permissions,
                'permission' => $role ? [
                    'id' => $role['id'],
                    'name' => $role['name'],
                    'slug' => $role['slug'],
                ] : null,
                'catalog' => $catalog,
            ],
            'domain' => $request->getHost(),
            'socket' => config('services.mobix_socket'),
            'flash' => [
                'success' => fn() => $request->session()->get('success'),
                'error'   => fn() => $request->session()->get('error'),
            ],
        ]);
    }
}
