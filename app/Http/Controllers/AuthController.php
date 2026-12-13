<?php

namespace App\Http\Controllers;

use App\Models\Mobix\MobixPermission;
use App\Models\Mobix\MobixUser;
use App\Support\MobixPermissionCatalog;
use App\Support\MobixPermissionCache;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class AuthController extends Controller
{
    public function login()
    {
        if (MobixUser::query()->exists()) {
            return Inertia::render('Auth/Login');
        }

        return redirect()->route('setup');
    }

    public function authenticate(Request $request)
    {
        $credentials = $request->validate([
            'login' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $user = MobixUser::query()
            ->where(function ($query) use ($credentials) {
                $query->where('username', $credentials['login'])
                    ->orWhere('email', $credentials['login']);
            })
            ->where('status', true)
            ->first();

        if (!$user || !Hash::check($credentials['password'], $user->password) || !Auth::loginUsingId($user->id, $request->boolean('remember'))) {
            throw ValidationException::withMessages([
                'login' => 'Giriş bilgileri hatalı veya kullanıcı pasif.',
            ]);
        }

        $user->forceFill(['last_login_at' => now()])->save();
        $request->session()->regenerate();

        return redirect()->intended('/');
    }

    public function setup()
    {
        abort_if(MobixUser::query()->exists(), 404);

        return Inertia::render('Auth/Setup');
    }

    public function createFirstUser(Request $request, MobixPermissionCatalog $catalog)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255', 'unique:mysql.mobix_users,email'],
            'username' => ['required', 'string', 'max:100', 'alpha_dash', 'unique:mysql.mobix_users,username'],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
        ]);

        $user = DB::connection('mysql')->transaction(function () use ($data, $catalog) {
            abort_if(MobixUser::query()->exists(), 404);

            $permissions = [];
            foreach ($catalog->all() as $item) {
                $permissions[$item['key']] = array_fill_keys(
                    array_column($item['actions'], 'key'),
                    true
                );
            }

            $role = MobixPermission::create([
                'name' => 'Sistem Yöneticisi',
                'slug' => 'admin',
                'permissions' => $permissions,
                'is_system' => true,
            ]);

            return MobixUser::create([
                'name' => $data['name'],
                'email' => $data['email'] ?? null,
                'username' => $data['username'],
                'password' => $data['password'],
                'permission_id' => $role->id,
                'status' => true,
            ]);
        });

        Auth::login($user);
        app(MobixPermissionCache::class)->invalidateRole((int) $user->permission_id);
        $request->session()->regenerate();

        return redirect()->intended('/');
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }
}
