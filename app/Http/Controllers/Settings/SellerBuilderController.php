<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Mx\MxService;
use App\Services\Settings\SellerBuilderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

class SellerBuilderController extends Controller
{
    public function __construct(private readonly SellerBuilderService $builder)
    {
    }

    public function index(): Response
    {
        return Inertia::render('Settings/Builder', [
            'templateSummary' => $this->builder->getTemplateSummary(),
        ]);
    }

    public function searchDomain(Request $request): JsonResponse
    {
        $query = trim((string) $request->input('query', ''));

        $services = MxService::query()
            ->select(['id', 'domain', 'status'])
            ->when($query !== '', fn ($q) => $q->where('domain', 'like', '%' . $query . '%'))
            ->whereNotNull('domain')
            ->where('domain', '!=', '')
            ->orderBy('domain')
            ->limit(25)
            ->get();

        $ids = $services->pluck('id')->all();

        $existingTheme = DB::connection(SellerBuilderService::CONNECTION)
            ->table('seller_theme_settings')
            ->whereIn('tenant_id', $ids)
            ->pluck('tenant_id')
            ->flip();

        $existingMenus = DB::connection(SellerBuilderService::CONNECTION)
            ->table('seller_menus')
            ->whereIn('tenant_id', $ids)
            ->pluck('tenant_id')
            ->flip();

        $configIds = DB::connection(SellerBuilderService::CONNECTION)
            ->table('seller_config')
            ->whereIn('tenant_id', $ids)
            ->pluck('id', 'tenant_id');

        $items = $services->map(function (MxService $service) use ($existingTheme, $existingMenus, $configIds) {
            $id = (int) $service->id;
            $hasExisting = $existingTheme->has($id) || $existingMenus->has($id);

            return [
                'id' => $id,
                'domain' => $service->domain,
                'status' => $service->status,
                'seller_config_id' => isset($configIds[$id]) ? (int) $configIds[$id] : null,
                'already_built' => $hasExisting,
            ];
        })->values();

        return response()->json([
            'items' => $items,
        ]);
    }

    public function run(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => ['required', 'integer', 'exists:mx_service,id'],
        ]);

        try {
            $result = $this->builder->provision((int) $validated['id']);

            return response()->json([
                'ok' => true,
                'message' => "{$result['domain']} (tenant_id: {$result['tenant_id']}) için varsayılan kayıtlar oluşturuldu.",
                'data' => $result,
            ]);
        } catch (RuntimeException $e) {
            return response()->json([
                'ok' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
