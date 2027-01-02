<?php

namespace App\Http\Controllers;

use App\Models\Mobix\MobixProdecer;
use App\Models\Mx\MxService;
use App\Models\Old\MxConfig;
use App\Models\Old\MxProduct;
use App\Models\Old\MxProductImage;
use App\Models\Old\MxProdecer;
use App\Models\Seller\SellerProdecer;
use App\Models\Seller\SellerProduct;
use App\Models\Seller\SellerProductImage;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Illuminate\Support\Facades\Log;

class MobixSyncController extends Controller
{
    public function index(){
        return Inertia::render('sync',[]);
    }

    // --- Adım 1: Domain'e göre prodecere listesini getir (tek sefer) ---
    public function prodecers(Request $request){
        $request->validate([
            'domain' => 'required|string|max:150',
        ]);

        $config = MxConfig::where('domain', $request->domain)->firstOrFail();
        $tenantId = $config->tenant_id;

        $prodecers = MxProdecer::
            where('tenant_id', $tenantId)
            ->orderBy('sort', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $mobixProdecers = MobixProdecer::whereIn('id', $prodecers->pluck('prodecer_id')->filter()->unique())
            ->get()
            ->keyBy('id');

        return [
            'success' => true,
            'domain' => $request->domain,
            'tenant_id' => $tenantId,
            'prodecers' => $prodecers->map(function ($p) use ($mobixProdecers) {
                $mp = $mobixProdecers->get($p->prodecer_id);

                return [
                    'id' => $p->id,
                    'prodecer_id' => $p->prodecer_id,
                    'name' => $mp?->name,
                    'company' => $mp?->company,
                    'logo' => $mp?->logo,
                    'src' => $mp?->src,
                    'product_count' => $p->product_count,
                    'special_product_count' => $p->special_product_count,
                    'private' => $p->private,
                    'sort' => $p->sort,
                ];
            }),
            'total_prodecers' => $prodecers->count(),
        ];
    }

    // --- Adım 2: Belirli bir prodecere ait ürünleri sayfalı (chunked) getir ---
    public function products(Request $request){
        $request->validate([
            'domain' => 'required|string|max:150',
            'prodecer_id' => 'required|integer',
            'page' => 'nullable|integer|min:1',
        ]);

        $config = MxConfig::where('domain', $request->domain)->firstOrFail();
        $tenantId = $config->tenant_id;
        $page = $request->page ?? 1;
        $perPage = 50;

        $prodecer = MxProdecer::where('tenant_id', $tenantId)->where('id', $request->prodecer_id)->firstOrFail();

        $p = MobixProdecer::where('id', $prodecer->prodecer_id)->firstOrFail();
        // SellerProdecer'ı oluştur/güncelle (ilk seferde)
        $sellerProdecer = SellerProdecer::updateOrCreate(
            ['tenant_id' => $tenantId, 'prodecer_id' => $p->id],
            [
                'country_id' => $p->country_id,
                'city_id' => $p->city_id,
                'town_id' => $p->town_id,
                'folder' => $p->folder,
                'name' => $p->name,
                'search_key' => $p->search_key == '' ? Str::slug($p->name) : $p->search_key,
                'company' => $p->company,
                'title' => $p->title,
                'tax_office' => $p->tax_office,
                'tax_number' => $p->tax_number,
                'address' => $p->address,
                'phone_country_id' => $p->phone_country_id,
                'phone_code' => $p->phone_code,
                'phone' => $p->phone,
                'whatsapp_country_id' => $p->whatsapp_country_id,
                'whatsapp_code' => $p->whatsapp_code,
                'whatsapp' => $p->whatsapp,
                'email' => $p->email,
                'web' => $p->web,
                'logo' => $p->logo,
                'map_x' => $p->map_x,
                'map_y' => $p->map_y,
                'product_count' => $prodecer->product_count,
                'special_product_count' => $prodecer->special_product_count,
                'special' => $prodecer->private,
                'sort' => $prodecer->sort,
            ]
        );

        $products = MxProduct::
            where('tenant_id', $tenantId)
            ->where('prodecer_id', $prodecer->prodecer_id)
            ->where('private',0)
            ->orderBy('id', 'asc')
            ->paginate($perPage, ['*'], 'page', $page);

        $syncedProducts = [];

        foreach ($products as $product) {
            $sellerProduct = SellerProduct::updateOrCreate(
                [
                    'tenant_id' => $tenantId,
                    'mx_id' => $product->mx_id,
                    'seller_prodecer_id' => $sellerProdecer->id,
                ],
                [
                    'mobix_prodecer_id' => $prodecer->id,
                    'category_id' => $product->category_id,
                    'category_sub_id' => $product->category_sub_id,
                    'name' => $product->name,
                    'search_key' => $product->search_key,
                    'code' => $product->code,
                    'folder' => $product->folder,
                    'slogan' => $product->slogan,
                    'lower_price' => $product->lower_price,
                    'price' => $product->price,
                    'currency' => $product->currency,
                    'season' => $product->season,
                    'slug' => $product->slug,
                    'title' => $product->title,
                    'description' => $product->description,
                    'keyword' => $product->keyword,
                    'showcase' => $product->showcase,
                    'bestseller' => $product->bestseller,
                    'news' => $product->news,
                    'news_date' => $product->news_date,
                    'explanation' => $product->explanation,
                    'private' => $product->private,
                    'image_count' => $product->image_count,
                    'delete_image_count' => $product->delete_image_count,
                    'stock_status' => $product->stock_status,
                    'view_count' => $product->view_count,
                    'statu' => $product->statu,
                ]
            );

            $syncedProducts[] = [
                'id' => $sellerProduct->id,
                'old_product_id' => $product->id, // görsel yüklemede gerekli
                'mx_id' => $sellerProduct->mx_id,
                'seller_prodecer_id' => $sellerProduct->seller_prodecer_id,
                'name' => $sellerProduct->name,
                'code' => $sellerProduct->code,
                'slug' => $sellerProduct->slug,
                'price' => $sellerProduct->price,
                'currency' => $sellerProduct->currency,
                'statu' => $sellerProduct->statu,
                'special' => $sellerProduct->private,
                'old_product' => [
                    'id' => $product->id,
                    'name' => $product->name,
                    'code' => $product->code,
                    'price' => $product->price,
                    'currency' => $product->currency,
                    'image_count' => $product->image_count,
                    'statu' => $product->statu,
                ],
            ];
        }

        return [
            'success' => true,
            'domain' => $request->domain,
            'tenant_id' => $tenantId,
            'prodecer_id' => $prodecer->id,
            'seller_prodecer_id' => $sellerProdecer->id,
            'products' => $syncedProducts,
            'current_page' => $products->currentPage(),
            'last_page' => $products->lastPage(),
            'per_page' => $products->perPage(),
            'total' => $products->total(),
            'has_more_pages' => $products->currentPage() < $products->lastPage(),
        ];
    }

    // --- Adım 3: Belirli bir ürüne ait görselleri sayfalı (chunked) getir ve seller_product_image'e kaydet ---
    public function images(Request $request){
        $request->validate([
            'domain' => 'required|string|max:150',
            'old_product_id' => 'required|integer', // MxProduct (eski sistem) id'si
            'seller_product_id' => 'nullable|integer',
            'seller_prodecer_id' => 'nullable|integer',
            'page' => 'nullable|integer|min:1',
        ]);

        $config = MxConfig::where('domain', $request->domain)->firstOrFail();
        $tenantId = $config->tenant_id;
        $page = $request->page ?? 1;
        $perPage = 100;

        $sellerProduct = null;
        if ($request->filled('seller_product_id')) {
            $sellerProduct = SellerProduct::where('tenant_id', $tenantId)
                ->where('id', $request->seller_product_id)
                ->first();
        }

        if (!$sellerProduct) {
            $oldProduct = MxProduct::where('tenant_id', $tenantId)
                ->where('id', $request->old_product_id)
                ->first();

            if ($oldProduct) {
                $sellerProduct = SellerProduct::where('tenant_id', $tenantId)
                    ->where('mx_id', $oldProduct->mx_id)
                    ->first();
            }
        }

        $sellerProdecerId = $request->seller_prodecer_id ?? $sellerProduct?->seller_prodecer_id;

        $images = MxProductImage::
            where('tenant_id', $tenantId)
            ->where('product_id', $request->old_product_id)
            ->orderBy('sort', 'asc')
            ->orderBy('id', 'asc')
            ->paginate($perPage, ['*'], 'page', $page);

        $syncedImages = [];
        $savedCount = 0;

        foreach ($images as $image) {
            $sellerProductImage = null;

            if ($sellerProduct && $sellerProdecerId) {
                $sellerProductImage = SellerProductImage::updateOrCreate(
                    [
                        'tenant_id' => $tenantId,
                        'product_id' => $sellerProduct->id,
                        'mx_id' => $image->mx_id,
                        'mx_product_image_id' => $image->mx_product_image_id,
                    ],
                    [
                        'seller_prodecer_id' => $sellerProdecerId,
                        'folder' => $image->folder,
                        'code' => $image->code,
                        'src' => $image->src,
                        'orjinal' => $image->orjinal,
                        'sort' => $image->sort,
                        'private' => $image->private,
                        'special' => $image->special,
                        'version' => $image->version,
                        'alt' => $image->alt ?? null,
                    ]
                );
                $savedCount++;
            }

            $syncedImages[] = [
                'id' => $sellerProductImage?->id ?? $image->id,
                'seller_product_image_id' => $sellerProductImage?->id,
                'tenant_id' => $image->tenant_id,
                'product_id' => $sellerProduct?->id ?? $image->product_id,
                'old_product_id' => $image->product_id,
                'seller_prodecer_id' => $sellerProdecerId,
                'mx_id' => $image->mx_id,
                'mx_product_image_id' => $image->mx_product_image_id,
                'folder' => $image->folder,
                'code' => $image->code,
                'src' => $image->src,
                'orjinal' => $image->orjinal,
                'sort' => $image->sort,
                'private' => $image->private,
                'special' => $image->special,
                'version' => $image->version,
                'alt' => $image->alt ?? null,
                'partition_key' => $image->partition_key,
                'synced' => $sellerProductImage !== null,
            ];
        }

        return [
            'success' => true,
            'domain' => $request->domain,
            'tenant_id' => $tenantId,
            'old_product_id' => $request->old_product_id,
            'seller_product_id' => $sellerProduct?->id,
            'seller_prodecer_id' => $sellerProdecerId,
            'synced' => $sellerProduct !== null && $sellerProdecerId !== null,
            'warning' => (!$sellerProduct || !$sellerProdecerId)
                ? 'SellerProduct veya seller_prodecer_id bulunamadı; görseller seller_product_image tablosuna yazılamadı.'
                : null,
            'saved_count' => $savedCount,
            'images' => $syncedImages,
            'current_page' => $images->currentPage(),
            'last_page' => $images->lastPage(),
            'per_page' => $images->perPage(),
            'total' => $images->total(),
            'has_more_pages' => $images->currentPage() < $images->lastPage(),
        ];
    }

    // --- Geriye uyumluluk: tek seferlik tüm senkronizasyon (büyük verilerde önerilmez) ---
    public function sync(Request $request){

        $request->validate([
            'domain' => 'required|string|max:150',
        ]);

        $domain = $request->domain;

        $service = MxService::where('domain', $domain)->first();

        $config = MxConfig::where('domain', $domain)->firstOrFail();
        $tenantId = $config->tenant_id;

        $prodecers = MxProdecer::
            where('tenant_id', $tenantId)
            ->orderBy('sort', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $syncedProdecers = [];
        $totalProduct = 0;
        $totalImage = 0;

        foreach ($prodecers as $prodecer) {

            $sellerProdecer = SellerProdecer::updateOrCreate(
                [
                    'tenant_id' => $tenantId,
                    'prodecer_id' => $prodecer->id,
                ],
                [
                    'country_id' => $prodecer->country_id,
                    'city_id' => $prodecer->city_id,
                    'town_id' => $prodecer->town_id,
                    'folder' => $prodecer->folder,
                    'name' => $prodecer->name,
                    'search_key' => $prodecer->search_key == '' ? Str::slug($prodecer->name) : $prodecer->search_key,
                    'company' => $prodecer->company,
                    'title' => $prodecer->title,
                    'tax_office' => $prodecer->tax_office,
                    'tax_number' => $prodecer->tax_number,
                    'address' => $prodecer->address,
                    'phone_country_id' => $prodecer->phone_country_id,
                    'phone_code' => $prodecer->phone_code,
                    'phone' => $prodecer->phone,
                    'whatsapp_country_id' => $prodecer->whatsapp_country_id,
                    'whatsapp_code' => $prodecer->whatsapp_code,
                    'whatsapp' => $prodecer->whatsapp,
                    'email' => $prodecer->email,
                    'web' => $prodecer->web,
                    'logo' => $prodecer->logo,
                    'map_x' => $prodecer->map_x,
                    'map_y' => $prodecer->map_y,
                    'product_count' => 0,
                    'special_product_count' => 0,
                    'private' => $prodecer->private,
                    'sort' => $prodecer->sort,
                ]
            );

            $products = MxProduct::
                where('tenant_id', $tenantId)
                ->where('prodecer_id', $prodecer->prodecer_id)
                ->orderBy('id', 'asc')
                ->get();

            $syncedProducts = [];

            foreach ($products as $product) {

                $sellerProduct = SellerProduct::updateOrCreate(
                    [
                        'tenant_id' => $tenantId,
                        'mx_id' => $product->mx_id,
                        'seller_prodecer_id' => $sellerProdecer->id,
                    ],
                    [
                        'mobix_prodecer_id' => $prodecer->id,
                        'category_id' => $product->category_id,
                        'category_sub_id' => $product->category_sub_id,
                        'name' => $product->name,
                        'search_key' => $product->search_key,
                        'code' => $product->code,
                        'folder' => $product->folder,
                        'slogan' => $product->slogan,
                        'lower_price' => $product->lower_price,
                        'price' => $product->price,
                        'currency' => $product->currency,
                        'season' => $product->season,
                        'slug' => $product->slug,
                        'title' => $product->title,
                        'description' => $product->description,
                        'keyword' => $product->keyword,
                        'showcase' => $product->showcase,
                        'bestseller' => $product->bestseller,
                        'news' => $product->news,
                        'news_date' => $product->news_date,
                        'explanation' => $product->explanation,
                        'private' => $product->private,
                        'image_count' => $product->image_count,
                        'delete_image_count' => $product->delete_image_count,
                        'stock_status' => $product->stock_status,
                        'view_count' => $product->view_count,
                        'statu' => $product->statu,
                    ]
                );

                $images = MxProductImage::
                    where('tenant_id', $tenantId)
                    ->where('product_id', $product->id)
                    ->orderBy('sort', 'asc')
                    ->orderBy('id', 'asc')
                    ->get();

                $syncedImages = [];

                foreach ($images as $image) {
                    $sellerProductImage = SellerProductImage::updateOrCreate(
                        [
                            'tenant_id' => $tenantId,
                            'product_id' => $sellerProduct->id,
                            'mx_id' => $image->mx_id,
                            'mx_product_image_id' => $image->mx_product_image_id,
                        ],
                        [
                            'seller_prodecer_id' => $sellerProdecer->id,
                            'folder' => $image->folder,
                            'code' => $image->code,
                            'src' => $image->src,
                            'orjinal' => $image->orjinal,
                            'sort' => $image->sort,
                            'private' => $image->private,
                            'special' => $image->special,
                            'version' => $image->version,
                            'alt' => $image->alt ?? null,
                        ]
                    );

                    $totalImage++;

                    $syncedImages[] = [
                        'id' => $sellerProductImage->id,
                        'tenant_id' => $sellerProductImage->tenant_id,
                        'product_id' => $sellerProductImage->product_id,
                        'seller_prodecer_id' => $sellerProductImage->seller_prodecer_id,
                        'mx_id' => $sellerProductImage->mx_id,
                        'mx_product_image_id' => $sellerProductImage->mx_product_image_id,
                        'folder' => $sellerProductImage->folder,
                        'code' => $sellerProductImage->code,
                        'src' => $sellerProductImage->src,
                        'orjinal' => $sellerProductImage->orjinal,
                        'sort' => $sellerProductImage->sort,
                        'private' => $sellerProductImage->private,
                        'special' => $sellerProductImage->special,
                        'version' => $sellerProductImage->version,
                        'alt' => $sellerProductImage->alt,
                        'old_image' => [
                            'id' => $image->id,
                            'tenant_id' => $image->tenant_id,
                            'product_id' => $image->product_id,
                            'mx_id' => $image->mx_id,
                            'mx_product_image_id' => $image->mx_product_image_id,
                            'folder' => $image->folder,
                            'code' => $image->code,
                            'src' => $image->src,
                            'orjinal' => $image->orjinal,
                            'sort' => $image->sort,
                            'private' => $image->private,
                            'special' => $image->special,
                            'partition_key' => $image->partition_key,
                        ],
                    ];
                }

                $totalProduct++;

                $syncedProducts[] = [
                    'id' => $sellerProduct->id,
                    'tenant_id' => $sellerProduct->tenant_id,
                    'mx_id' => $sellerProduct->mx_id,
                    'seller_prodecer_id' => $sellerProduct->seller_prodecer_id,
                    'mobix_prodecer_id' => $sellerProduct->mobix_prodecer_id,
                    'name' => $sellerProduct->name,
                    'code' => $sellerProduct->code,
                    'slug' => $sellerProduct->slug,
                    'price' => $sellerProduct->price,
                    'currency' => $sellerProduct->currency,
                    'image_count' => $sellerProduct->image_count,
                    'stock_status' => $sellerProduct->stock_status,
                    'statu' => $sellerProduct->statu,
                    'private' => $sellerProduct->private,
                    'old_product' => [
                        'id' => $product->id,
                        'tenant_id' => $product->tenant_id,
                        'mx_id' => $product->mx_id,
                        'prodecer_id' => $product->prodecer_id,
                        'name' => $product->name,
                        'code' => $product->code,
                        'slug' => $product->slug,
                        'price' => $product->price,
                        'currency' => $product->currency,
                        'image_count' => $product->image_count,
                        'stock_status' => $product->stock_status,
                        'statu' => $product->statu,
                        'private' => $product->private,
                    ],
                    'images' => $syncedImages,
                    'images_count' => count($syncedImages),
                ];
            }

            $syncedProdecers[] = [
                'id' => $sellerProdecer->id,
                'tenant_id' => $sellerProdecer->tenant_id,
                'prodecer_id' => $sellerProdecer->prodecer_id,
                'product_count' => $sellerProdecer->product_count,
                'special_product_count' => $sellerProdecer->special_product_count,
                'private' => $sellerProdecer->private,
                'sort' => $sellerProdecer->sort,
                'old_prodecer' => [
                    'id' => $prodecer->id,
                    'tenant_id' => $prodecer->tenant_id,
                    'prodecer_id' => $prodecer->prodecer_id,
                    'product_count' => $prodecer->product_count,
                    'special_product_count' => $prodecer->special_product_count,
                    'private' => $prodecer->private,
                    'sort' => $prodecer->sort,
                ],
                'products' => $syncedProducts,
                'products_count' => count($syncedProducts),
            ];
        }

        Log::info('MobixSync: sync completed', [
            'domain' => $domain,
            'tenant_id' => $tenantId,
            'prodecer_count' => count($syncedProdecers),
            'product_count' => $totalProduct,
            'image_count' => $totalImage,
        ]);

        return [
            'success' => true,
            'domain' => $domain,
            'service' => $service,
            'config' => $config,
            'tenant_id' => $tenantId,
            'prodecers' => $syncedProdecers,
            'total_prodecers' => count($syncedProdecers),
            'total_product' => $totalProduct,
            'total_image' => $totalImage,
        ];
    }
}
