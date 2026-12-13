<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Mobix\MobixPermission;
use App\Support\MobixPermissionCatalog;
use App\Support\MobixPermissionCache;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class MobixPermissionController extends Controller
{
    public function index(MobixPermissionCatalog $catalog)
    {
        $catalogItems = $catalog->all();
        $roles = MobixPermission::query()
            ->withCount('users')
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'permissions', 'is_system']);

        $roles->each(function (MobixPermission $role) use ($catalogItems) {
            if ($role->slug === 'admin' && $role->is_system) {
                $role->permissions = collect($catalogItems)->mapWithKeys(fn ($item) => [
                    $item['key'] => array_fill_keys(array_column($item['actions'], 'key'), true),
                ])->all();
            }
        });

        return Inertia::render('Settings/Permissions', [
            'roles' => $roles,
            'catalog' => collect($catalogItems)->unique('key')->values(),
        ]);
    }

    public function save(Request $request, MobixPermissionCatalog $catalog, MobixPermissionCache $permissionCache)
    {
        $data = $request->validate([
            'role_id' => ['nullable', 'integer'],
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('mysql.mobix_permissions', 'name')->ignore($request->input('role_id')),
            ],
            'permissions' => ['required', 'array'],
            'permissions.*.key' => ['required', 'string', 'distinct', Rule::in($catalog->keys())],
            'permissions.*.actions' => ['required', 'array'],
            'permissions.*.actions.*' => ['sometimes', 'boolean'],
        ]);

        $entries = collect($catalog->all())->keyBy('key');
        $submitted = collect($data['permissions'])->keyBy('key');
        $permissions = [];

        foreach ($entries as $key => $entry) {
            $submittedActions = $submitted->get($key)['actions'] ?? [];
            $actionKeys = array_column($entry['actions'], 'key');
            if (array_diff(array_keys($submittedActions), $actionKeys) !== []) {
                throw ValidationException::withMessages(['permissions' => "“{$entry['label']}” için geçersiz işlem gönderildi."]);
            }

            $permissions[$key] = [];
            foreach ($entry['actions'] as $action) {
                $permissions[$key][$action['key']] = (bool) ($submittedActions[$action['key']] ?? ($action['key'] === 'list'));
            }
        }

        if (!empty($data['role_id'])) {
            $role = MobixPermission::query()->findOrFail($data['role_id']);
            abort_if($role->is_system, 403, 'Sistem rolü düzenlenemez.');
        } else {
            $role = new MobixPermission();
            $role->slug = $this->uniqueSlug($data['name']);
        }

        $role->name = $data['name'];
        $role->permissions = $permissions;
        $role->is_system = false;
        $role->save();
        $permissionCache->invalidateRole((int) $role->id);

        return back()->with('success', 'Yetki grubu kaydedildi.');
    }

    public function destroy(MobixPermission $permission, MobixPermissionCache $permissionCache)
    {
        abort_if($permission->is_system, 403, 'Sistem rolü silinemez.');
        abort_if($permission->users()->exists(), 422, 'Bu gruba bağlı kullanıcılar var; önce kullanıcı yetkilerini değiştirin.');
        $permissionCache->invalidateRole((int) $permission->id);
        $permission->delete();

        return back()->with('success', 'Yetki grubu silindi.');
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'yetki';
        $slug = $base;
        $suffix = 2;
        while (MobixPermission::query()->where('slug', $slug)->exists()) {
            $slug = $base . '-' . $suffix++;
        }

        return $slug;
    }
}
