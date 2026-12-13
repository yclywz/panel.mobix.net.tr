<?php

namespace App\Http\Middleware;

use App\Support\MobixPermissionCatalog;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class CheckMobixPermission
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (!$user) {
            return redirect()->guest(route('login'));
        }
        if (!$user->status) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('login')->withErrors(['login' => 'Bu kullanıcı hesabı pasif.']);
        }

        $item = app(MobixPermissionCatalog::class)->matchPath($request->path());
        if (!$item) {
            return $next($request);
        }

        $action = $this->operationAction($request, $item) ?? $this->action($request, $item['matched_route']);
        abort_unless($user->hasPanelPermission($item['key'], $action), 403);

        return $next($request);
    }

    private function operationAction(Request $request, array $item): ?string
    {
        $path = '/' . trim($request->path(), '/');
        $base = '/' . trim($item['matched_route'], '/');
        $relativePath = $base === '/'
            ? trim($path, '/')
            : trim(substr($path, strlen(rtrim($base, '/'))), '/');
        $method = strtoupper($request->method() === 'HEAD' ? 'GET' : $request->method());

        foreach ($item['actions'] ?? [] as $action) {
            foreach ($action['operations'] ?? [] as $operation) {
                [$operationMethod, $pattern] = array_pad(explode(':', $operation, 2), 2, '');
                if (strtoupper($operationMethod) !== $method) {
                    continue;
                }

                if ($this->matchesOperationPath($relativePath, $pattern)) {
                    return $action['key'];
                }
            }
        }

        return null;
    }

    private function matchesOperationPath(string $path, string $pattern): bool
    {
        if ($pattern === '') {
            return $path === '';
        }
        if ($pattern === '*') {
            return true;
        }

        $regex = preg_quote(trim($pattern, '/'), '#');
        $regex = str_replace('\\*', '[^/]+', $regex);

        return (bool) preg_match('#^' . $regex . '$#', $path);
    }

    private function action(Request $request, string $matchedRoute): string
    {
        $path = strtolower(trim($request->path(), '/'));
        $segments = explode('/', $path);
        $lastSegment = strtolower((string) last($segments));
        $routeSegments = explode('/', strtolower(trim($matchedRoute, '/')));
        $remainder = array_slice($segments, count($routeSegments));
        $firstRemainder = strtolower((string) ($remainder[0] ?? ''));

        if (in_array($firstRemainder, ['add', 'create', 'store'], true) || in_array($lastSegment, ['add', 'create', 'store'], true)) {
            return 'create';
        }
        if (in_array($firstRemainder, ['edit', 'update', 'detail', 'upload', 'save'], true)
            || in_array($lastSegment, ['edit', 'update', 'detail', 'upload', 'save'], true)
            || in_array($request->method(), ['PUT', 'PATCH'], true)) {
            return 'edit';
        }
        if (in_array($lastSegment, ['delete', 'destroy', 'remove'], true) || $request->isMethod('DELETE')) {
            return 'delete';
        }
        if (!$request->isMethod('GET')) {
            $method = $lastSegment;
            if (in_array($method, ['set-insert', 'insert', 'store', 'add', 'create'], true)) {
                return 'create';
            }
            if (preg_match('/(^|[-_])(get|list|search|find)([-_]|$)/', $method)) {
                return 'list';
            }
            if (preg_match('/(^|[-_])(delete|destroy|remove)([-_]|$)/', $method)) {
                return 'delete';
            }
            if (preg_match('/(^|[-_])(update|edit|toggle|set|save)([-_]|$)/', $method)) {
                return 'edit';
            }
            return 'create';
        }

        return 'list';
    }
}
