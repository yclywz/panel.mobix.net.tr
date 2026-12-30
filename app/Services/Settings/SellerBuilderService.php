<?php

namespace App\Services\Settings;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use RuntimeException;

class SellerBuilderService
{
    public const CONNECTION = 'mysql';

    private string $templatePath;

    public function __construct(?string $templatePath = null)
    {
        $this->templatePath = $templatePath ?? database_path('data/seller_builder_template.json');
    }

    public function loadTemplate(): array
    {
        if (!File::exists($this->templatePath)) {
            throw new RuntimeException('Şablon dosyası bulunamadı: ' . $this->templatePath);
        }

        $decoded = json_decode(File::get($this->templatePath), true);
        if (!is_array($decoded)) {
            throw new RuntimeException('Şablon dosyası geçerli bir JSON değil.');
        }

        return $decoded;
    }

    public function getTemplateSummary(): array
    {
        $template = $this->loadTemplate();

        return [
            'meta' => $template['meta'] ?? [],
            'counts' => [
                'seller_theme_settings' => isset($template['seller_theme_settings']) ? 1 : 0,
                'seller_menus' => count($template['seller_menus'] ?? []),
                'seller_menu_items' => count($template['seller_menu_items'] ?? []),
                'seller_menu_item_translations' => count($template['seller_menu_item_translations'] ?? []),
            ],
        ];
    }

    public function getExistingCounts(int $tenantId): array
    {
        $db = DB::connection(self::CONNECTION);

        return [
            'seller_theme_settings' => $db->table('seller_theme_settings')->where('tenant_id', $tenantId)->count(),
            'seller_menus' => $db->table('seller_menus')->where('tenant_id', $tenantId)->count(),
            'seller_menu_items' => $db->table('seller_menu_items')->where('tenant_id', $tenantId)->count(),
            'seller_menu_item_translations' => $db->table('seller_menu_item_translations')->where('tenant_id', $tenantId)->count(),
        ];
    }

    public function hasExistingRecords(int $tenantId): bool
    {
        $counts = $this->getExistingCounts($tenantId);

        return array_sum($counts) > 0;
    }

    public function provision(int $serviceId): array
    {
        $db = DB::connection(self::CONNECTION);

        $service = $db->table('mx_service')->select('id', 'domain', 'status')->where('id', $serviceId)->first();
        if (!$service) {
            throw new RuntimeException('Seçilen mx_service kaydı bulunamadı.');
        }

        $tenantId = (int) $service->id;

        $existing = $this->getExistingCounts($tenantId);
        if (array_sum($existing) > 0) {
            $nonEmpty = collect($existing)
                ->filter(fn (int $count) => $count > 0)
                ->map(fn (int $count, string $table) => "{$table} ({$count})")
                ->values()
                ->implode(', ');

            throw new RuntimeException("Bu tenant (ID: {$tenantId}, {$service->domain}) için zaten kayıt mevcut: {$nonEmpty}. Çift kayıt oluşturulmadı.");
        }

        $sellerConfig = $db->table('seller_config')->select('id', 'tenant_id')->where('tenant_id', $tenantId)->first();
        if (!$sellerConfig) {
            throw new RuntimeException("seller_config tablosunda tenant_id = {$tenantId} ({$service->domain}) kaydı bulunamadı.");
        }

        $template = $this->loadTemplate();
        $now = now();

        $created = $db->transaction(function () use ($db, $template, $tenantId, $sellerConfig, $now) {
            $counts = [
                'seller_theme_settings' => 0,
                'seller_menus' => 0,
                'seller_menu_items' => 0,
                'seller_menu_item_translations' => 0,
            ];

            // 1. seller_theme_settings
            $themeTemplate = $template['seller_theme_settings'] ?? null;
            if (is_array($themeTemplate)) {
                $themeRow = [
                    'tenant_id' => $tenantId,
                    'seller_config_id' => (int) $sellerConfig->id,
                    'seller_theme_id' => $themeTemplate['seller_theme_id'] ?? null,
                    'colors' => $this->encodeJsonIfNeeded($themeTemplate['colors'] ?? null),
                    'header' => $this->encodeJsonIfNeeded($themeTemplate['header'] ?? null),
                    'footer' => $this->encodeJsonIfNeeded($themeTemplate['footer'] ?? null),
                    'social_sidebar' => $this->encodeJsonIfNeeded($themeTemplate['social_sidebar'] ?? null),
                    'cookie_consent' => $this->encodeJsonIfNeeded($themeTemplate['cookie_consent'] ?? null),
                    'contact_widget' => $this->encodeJsonIfNeeded($themeTemplate['contact_widget'] ?? null),
                    'created_at' => $now,
                    'updated_at' => $now,
                ];

                $db->table('seller_theme_settings')->insert($themeRow);
                $counts['seller_theme_settings'] = 1;
            }

            // 2. seller_menus
            $menuIdMap = [];
            foreach ($template['seller_menus'] ?? [] as $menu) {
                $newMenuId = $db->table('seller_menus')->insertGetId([
                    'tenant_id' => $tenantId,
                    'location' => $menu['location'],
                    'name' => $menu['name'],
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                if (isset($menu['template_id'])) {
                    $menuIdMap[(int) $menu['template_id']] = (int) $newMenuId;
                }
                $counts['seller_menus']++;
            }

            // 3. seller_menu_items (two-pass for parent_id safety)
            $menuItemIdMap = [];
            $pendingParents = [];
            foreach ($template['seller_menu_items'] ?? [] as $item) {
                $oldMenuId = isset($item['template_seller_menu_id']) ? (int) $item['template_seller_menu_id'] : null;
                if ($oldMenuId === null || !isset($menuIdMap[$oldMenuId])) {
                    throw new RuntimeException("Şablondaki seller_menu_items kaydı için eşleşen seller_menu_id ({$oldMenuId}) bulunamadı.");
                }

                $newItemId = $db->table('seller_menu_items')->insertGetId([
                    'tenant_id' => $tenantId,
                    'seller_menu_id' => $menuIdMap[$oldMenuId],
                    'parent_id' => null,
                    'source_key' => $item['source_key'] ?? null,
                    'source_id' => $item['source_id'] ?? null,
                    'url' => $item['url'] ?? null,
                    'target' => $item['target'] ?? '_self',
                    'display_type' => $item['display_type'] ?? 'dropdown',
                    'sort' => (int) ($item['sort'] ?? 0),
                    'is_active' => (int) ($item['is_active'] ?? 1),
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                if (isset($item['template_id'])) {
                    $menuItemIdMap[(int) $item['template_id']] = (int) $newItemId;
                }
                if (!empty($item['template_parent_id'])) {
                    $pendingParents[] = [
                        'new_id' => (int) $newItemId,
                        'old_parent_id' => (int) $item['template_parent_id'],
                    ];
                }
                $counts['seller_menu_items']++;
            }

            foreach ($pendingParents as $pending) {
                $newParentId = $menuItemIdMap[$pending['old_parent_id']] ?? null;
                if ($newParentId !== null) {
                    $db->table('seller_menu_items')
                        ->where('id', $pending['new_id'])
                        ->update(['parent_id' => $newParentId]);
                }
            }

            // 4. seller_menu_item_translations
            foreach ($template['seller_menu_item_translations'] ?? [] as $translation) {
                $oldItemId = isset($translation['template_seller_menu_item_id']) ? (int) $translation['template_seller_menu_item_id'] : null;
                if ($oldItemId === null || !isset($menuItemIdMap[$oldItemId])) {
                    continue;
                }

                $db->table('seller_menu_item_translations')->insert([
                    'tenant_id' => $tenantId,
                    'seller_menu_item_id' => $menuItemIdMap[$oldItemId],
                    'locale' => $translation['locale'],
                    'label' => $translation['label'] ?? null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                $counts['seller_menu_item_translations']++;
            }

            return $counts;
        });

        return [
            'tenant_id' => $tenantId,
            'domain' => $service->domain,
            'seller_config_id' => (int) $sellerConfig->id,
            'counts' => $created,
        ];
    }

    private function encodeJsonIfNeeded(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        if (is_string($value)) {
            return $value;
        }

        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
