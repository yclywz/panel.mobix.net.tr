<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Mobix\MobixPermission;
use App\Models\Mobix\MobixUser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class MobixUserController extends Controller
{
    public function index()
    {
        return Inertia::render('Settings/Users', [
            'users' => MobixUser::query()
                ->with('permission:id,name')
                ->orderBy('name')
                ->get(['id', 'name', 'email', 'username', 'permission_id', 'status', 'last_login_at']),
            'roles' => MobixPermission::query()->orderBy('name')->get(['id', 'name', 'slug', 'is_system']),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:100', 'alpha_dash', 'unique:mysql.mobix_users,username'],
            'email' => ['nullable', 'email', 'max:255', 'unique:mysql.mobix_users,email'],
            'permission_id' => ['required', 'integer', Rule::exists('mysql.mobix_permissions', 'id')],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
        ]);

        MobixUser::create($data + ['status' => true]);

        return back()->with('success', 'Kullanıcı oluşturuldu.');
    }

    public function update(Request $request, MobixUser $user)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:100', 'alpha_dash', Rule::unique('mysql.mobix_users', 'username')->ignore($user->id)],
            'email' => ['nullable', 'email', 'max:255', Rule::unique('mysql.mobix_users', 'email')->ignore($user->id)],
            'permission_id' => ['required', 'integer', Rule::exists('mysql.mobix_permissions', 'id')],
            'status' => ['required', 'boolean'],
            'password' => ['nullable', 'string', 'min:10', 'confirmed'],
        ]);

        if ((int) $user->id === (int) Auth::id()
            && (!$data['status'] || (int) $data['permission_id'] !== (int) $user->permission_id)) {
            abort(422, 'Kendi hesabınızı pasifleştiremez veya yetki grubunuzu değiştiremezsiniz.');
        }

        if (
            $user->permission?->slug === 'admin'
            && ((int) $data['permission_id'] !== (int) $user->permission_id || !$data['status'])
            && MobixUser::query()->where('permission_id', $user->permission_id)->count() <= 1
        ) {
            abort(422, 'Mağazanın son yönetici kullanıcısının yetkisi kaldırılamaz.');
        }

        $user->fill(collect($data)->except('password')->all());
        if (!empty($data['password'])) {
            $user->password = $data['password'];
        }
        $user->save();

        return back()->with('success', 'Kullanıcı güncellendi.');
    }

    public function destroy(MobixUser $user)
    {
        abort_if((int) $user->id === (int) Auth::id(), 422, 'Kendi hesabınızı silemezsiniz.');

        if ($user->permission?->slug === 'admin' && MobixUser::query()->where('permission_id', $user->permission_id)->count() <= 1) {
            abort(422, 'Son yönetici hesabı silinemez.');
        }

        $user->delete();

        return back()->with('success', 'Kullanıcı silindi.');
    }
}
