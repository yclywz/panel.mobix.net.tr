<?php

namespace App\Support;

use Illuminate\Support\Str;

class MobixPermissionCatalog
{
    public const ACTIONS = [
        ['key' => 'list', 'label' => 'Görüntüle'],
        ['key' => 'create', 'label' => 'Ekle'],
        ['key' => 'edit', 'label' => 'Düzenle'],
        ['key' => 'delete', 'label' => 'Sil'],
    ];

    public function all(): array
    {
        $menu = json_decode(file_get_contents(resource_path('js/data/menu.json')), true) ?? [];
        $items = [];

        foreach ($menu as $section) {
            if (
                empty($section['id']) ||
                empty($section['children']) ||
                ($section['hidden'] ?? false) ||
                ($section['disabled'] ?? false) ||
                (($section['status'] ?? true) === false)
            ) {
                continue;
            }

            $this->collect($section['children'], $section['id'], [], $items);
        }

        return $items;
    }

    public function keys(): array
    {
        return array_column($this->all(), 'key');
    }

    public function matchPath(string $path): ?array
    {
        $path = '/' . trim(parse_url($path, PHP_URL_PATH) ?: '/', '/');
        $matches = [];

        foreach ($this->all() as $item) {
            foreach ($item['routes'] as $route) {
                $route = '/' . trim($route, '/');
                if ($route === $path || ($route !== '/' && str_starts_with($path, rtrim($route, '/') . '/'))) {
                    $matches[] = $item + ['matched_route' => $route];
                }
            }
        }

        usort($matches, fn ($a, $b) => strlen($b['matched_route']) <=> strlen($a['matched_route']));

        return $matches[0] ?? null;
    }

    private function collect(array $children, string $menuId, array $parents, array &$items): void
    {
        foreach ($children as $child) {
            if (in_array($child['type'] ?? null, ['header', 'divider'], true)) {
                continue;
            }
            if (($child['hidden'] ?? false) || ($child['disabled'] ?? false) || (($child['status'] ?? true) === false)) {
                continue;
            }

            $labels = array_merge($parents, array_filter([$child['label'] ?? null]));
            if (!empty($child['children'])) {
                $this->collect($child['children'], $menuId, $labels, $items);
                continue;
            }
            if (empty($child['route'])) {
                continue;
            }

            $key = $child['permissionKey'] ?? implode('.', array_map(
                fn ($part) => Str::slug((string) $part),
                array_merge([$menuId], $labels)
            ));

            $items[] = [
                'key' => $key,
                'menu_id' => $menuId,
                'labels' => $labels,
                'label' => $child['label'] ?? '',
                'route' => $child['route'],
                'routes' => array_values(array_unique(array_merge(
                    [$child['route']],
                    $child['permissionRoutes'] ?? []
                ))),
                'actions' => $child['actions'] ?? self::ACTIONS,
            ];
        }
    }
}
