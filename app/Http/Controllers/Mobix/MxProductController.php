<?php

namespace App\Http\Controllers\Mobix;

use App\Http\Controllers\Controller;
use App\Jobs\ProductImageJob;
use App\Models\Mobix\MobixProduct;
use App\Models\Mobix\MobixProductColor;
use App\Models\Mobix\MobixProductImage;
use App\Models\Mx\TenantSellerProduct;
use App\Models\Seller\SellerProduct;
use Illuminate\Bus\Batch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Symfony\Component\Process\Exception\ProcessFailedException;
use Symfony\Component\Process\Process;
use Throwable;

class MxProductController extends Controller
{
    public function index()
    {
        return Inertia::render('Mobix/Product/MxProductList', [
            "prodecer" => MxProdecerCache(),
            "category" => MxCategoryCache(),
        ]);
    }

    public function detail(Request $request)
    {
        return Inertia::render('Mobix/Product/MxProductDetail/MxProductDetail', [
            "product" => MobixProduct::
            with([
                'prodecer' => fn($q) => $q->select('id', 'country_id', 'city_id', 'town_id', 'country_name', 'city_name', 'town_name', 'name', 'address', 'folder', 'logo'),
                'image' => fn($q) => $q->select('id', 'product_id', 'folder', 'src', 'cdn'),
                'category' => fn($q) => $q->select('id', 'json'),
                'category_sub' => fn($q) => $q->select('id', 'json'),
            ])
                ->where('id', $request->id)
                ->first()
        ]);
    }

    public function upload(Request $request)
    {
        return Inertia::render('Mobix/Product/MxProductUpload/MxProductUpload', [
            "images" => MobixProductImage::select('id', 'folder', 'src', 'cdn', 'sort', 'width', 'height', 'size')->where('product_id', $request->id)->orderBy('sort','asc')->get()->append(['full_src']),
            "imageSizes" => [
                'width' => config('app.crop_orj_img_witdh'),
                'height' => config('app.crop_orj_img_height'),
            ],
        ]);
    }

    public function add()
    {
        return Inertia::render('Mobix/Product/MxProductAdd', [
            "locales" => config('app.locales'),
            "prodecer" => MxProdecerCache(),
            "category" => MxCategoryCache(),
            "color" => MobixProductColor::orderBy('product_count', 'desc')->limit(12)->get(),
            "imageSizes" => [
                'width' => config('app.crop_orj_img_witdh'),
                'height' => config('app.crop_orj_img_height'),
            ],
            "season" => date('Y')
        ]);
    }

    public function test(Request $request)
    {

        $skipped = 0;
        $page = max(1, (int)request('page', 1));
        $perPage = 1000;
        $offset = ($page - 1) * $perPage;

        $query = SellerProduct::with([
            'config' => fn($q) => $q->select('id', 'tenant_id')->with(['service'])
        ]);

        $total = $query->count();

        $products = $query->skip($offset)->take($perPage)->get();


        foreach ($products as $item) {
            //if($item->config){
            TenantSellerProduct::updateOrCreate([
                'seller_product_id' => $item->id,
                'product_id' => $item->mx_id,
            ], [
                'tenant_id' => $item->tenant_id,
                'seller_id' => $item->config->service?->parent_id ?? null,
            ]);
            //}
        }


        echo '<a href="/mobix/product/test/' . $request->page + 1 . '">' . $request->page + 1 . '</a><br><br>';
        echo ceil($total / 1000) . ' - ' . $total;

        echo '<script> setTimeout(function (){location.href = "/mobix/product/test/' . $request->page + 1 . '" },2500); </script>';
    }


    // POST

    public function getList(Request $request)
    {
        $sortable = [
            'id' => 'id',
            'seller_count' => 'seller_count',
        ];

        $orderColumn = 'id';
        $orderDirection = 'desc';

        if ($request->filled('orderby')) {
            $exp = explode('@', $request->orderby);

            if (isset($sortable[$exp[0]])) {
                $orderColumn = $sortable[$exp[0]];
            }

            if (isset($exp[1]) && in_array(strtolower($exp[1]), ['asc', 'desc'], true)) {
                $orderDirection = strtolower($exp[1]);
            }
        }

        $search = trim((string)$request->search);

        return MobixProduct::query()
            ->select('id', 'prodecer_id', 'category_id', 'category_sub_id', 'code', 'name', 'season', 'seller_count', 'image_count')
            ->with([
                'prodecer' => fn($q) => $q->select('id', 'country_id', 'city_id', 'town_id', 'country_name', 'city_name', 'town_name', 'name', 'folder', 'logo'),
                'image' => fn($q) => $q->select('id', 'product_id', 'folder', 'src', 'cdn'),
                'category' => fn($q) => $q->select('id', 'json'),
                'category_sub' => fn($q) => $q->select('id', 'json'),
            ])
            ->when($request->prodecer_id > 0, fn($q) => $q->where('prodecer_id', $request->prodecer_id))
            ->when($request->category_id > 0, fn($q) => $q->where('category_id', $request->category_id))
            ->when($request->category_sub_id > 0, fn($q) => $q->where('category_sub_id', $request->category_sub_id))
            ->when($search !== '', fn($q) => $q->where('search_key', 'like', Str::slug($search) . '%'))
            ->orderBy($orderColumn, $orderDirection)
            ->paginate(15);
    }


    public function setInsert(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'prodecer_id' => 'nullable|integer',
            'category_id' => 'nullable|integer',
            'category_sub_id' => 'nullable|integer',
            'slug' => 'nullable|string|max:255',
        ]);

        $folder = 'PRD-' . str()->random(15);


        $product = MobixProduct::create([
            'prodecer_id' => $request->prodecer_id,
            'category_id' => $request->category_id,
            'category_sub_id' => $request->category_sub_id,
            'name' => $request->name,
            'code' => $folder,
            'search_key' => Str::slug($request->name),
            'slug' => $request->slug,
            'season' => $request->season ?? '',
            'folder' => $folder,
            'title' => $request->title,
            'description' => $request->description,
            'explanation' => $request->explanation,
            'color' => $request->color ? json_decode($request->color, true) : null,
        ]);

        $images = [];
        $sort = 0;


        // Local dosyaları işle (resize jobs'da yapılacak)
        if ($request->hasFile('files')) {
            foreach ($request->file('files') as $file) {

                $ext = $file->getClientOriginalExtension() ?: 'webp';
                $code = str()->random(15);
                $fileName = Str::slug($request->name) . '-' . $code . '.' . $ext;

                $file->storeAs($folder, 'mx-' . $fileName, 'public');
                $file->storeAs($folder, $fileName, 'public');
                $file->storeAs($folder, 'min-' . $fileName, 'public');

                $images[] = [
                    'code' => $code,
                    'folder' => $folder,
                    'src' => $fileName,
                    'sort' => $sort++,
                    'orjinal' => $file->getClientOriginalName(),
                ];
            }
        }

        // Download URL'lerden dosyaları taşı (resize jobs'da yapılacak)
        if ($request->has('download_urls')) {
            foreach ($request->input('download_urls') as $url) {
                if (substr($url, 0, 22) !== '/storage/temp/scraped/') {
                    continue;
                }

                $code = str()->random(15);
                $fileName = basename($url);
                $tempPath = storage_path('app/public/temp/scraped/' . $fileName);

                if (!file_exists($tempPath)) {
                    continue;
                }

                $newFileName = Str::slug($request->name) . '_' . $code . '.webp';
                $contents = file_get_contents($tempPath);

                Storage::disk('public')->put($folder . '/mx-' . $newFileName, $contents);
                Storage::disk('public')->put($folder . '/' . $newFileName, $contents);
                Storage::disk('public')->put($folder . '/min-' . $newFileName, $contents);

                @unlink($tempPath);

                $images[] = [
                    'code' => $code,
                    'folder' => $folder,
                    'src' => $newFileName,
                    'sort' => $sort++,
                    'orjinal' => $fileName,
                ];
            }
        }

        $jobs = [];

        foreach ($images as $imageData) {
            $imageData['product_id'] = $product->id;

            $product_image = MobixProductImage::create([
                'code' => $imageData['code'],
                'product_id' => $imageData['product_id'],
                'folder' => $imageData['folder'],
                'src' => $imageData['src'],
                'sort' => $imageData['sort'],
                'orjinal' => $imageData['orjinal'],
            ]);

            $imageData['product_image_id'] = $product_image->id;

            $jobs[] = new ProductImageJob($imageData);
        }

        if (!empty($jobs)) {
            $connectionName = config('queue.batching.database', config('database.default'));

            $batch = DB::connection($connectionName)->transaction(function () use ($jobs, $product) {
                return Bus::batch($jobs)
                    ->allowFailures()
                    ->then(function (Batch $batch) use ($product) {

                    })
                    ->catch(function (Batch $batch, Throwable $e) {
                        Log::error('Batch hata aldı', ['error' => $e->getMessage()]);
                    })
                    ->onQueue('productImage')
                    ->dispatch();
            });
        } else {
            //$product->update(['image_status' => 'completed']);
        }

        // Boşsa geçici klasörü sil
        $tempDir = storage_path('app/public/temp/scraped');
        if (is_dir($tempDir) && count(glob($tempDir . DIRECTORY_SEPARATOR . '*')) === 0) {
            @rmdir($tempDir);
        }

        return response()->json([
            'status' => 'success',
            'msg' => 'Ürün başarıyla kaydedildi.'
        ]);
    }


    public function getImageList(Request $request)
    {
        return MobixProductImage::where('product_id', $request->product_id)->orderBy('sort', 'asc')->get()->append(['full_src']);
    }

    public function getSellerList(Request $request)
    {
        return TenantSellerProduct::with([
            'seller' => fn($q) => $q->select('id', 'country_id', 'city_id', 'town_id', 'name', 'logo')->with([
                'country' => fn($q) => $q->select('id', 'name'),
                'city' => fn($q) => $q->select('id', 'name'),
                'town' => fn($q) => $q->select('id', 'name'),
            ])
        ])
            ->where('seller_id', '<>', null)
            ->where('product_id', $request->product_id)->get();
    }

    public function colorSearch(Request $request)
    {

        if ($request->input('search') == "") {
            return MobixProductColor::orderBy('product_count', 'desc')->limit(12)->get();
        }

        $search = $this->turkishLower($request->input('search'));

        return MobixProductColor::whereRaw(
            "MATCH(tr_search) AGAINST(? IN BOOLEAN MODE)",
            [$search . '*']   // sonuna * koyarsan "içeren/başlayan" gibi davranır
        )
            ->orderBy('product_count', 'desc')
            ->limit(12)
            ->get();
    }

    function turkishLower(string $str): string
    {
        $search = ['İ', 'I', 'Ş', 'Ğ', 'Ü', 'Ç', 'Ö'];
        $replace = ['i', 'ı', 'ş', 'ğ', 'ü', 'ç', 'ö'];
        return mb_strtolower(str_replace($search, $replace, $str), 'UTF-8');
    }

    public function webImageSearch(Request $request)
    {

        $startTime = microtime(true); // İşlem başlamadan önce zaman damgası al

        $arguments = [
            '/usr/bin/python3',
            base_path('python/scraper.py'),
            $request->url,
            '--min_width',
            $request->width ?? 500,
        ];

        // Type flag'lerini ekle
        $types = $request->types ?? [];

        if (in_array("type_img", $types)) {
            $arguments[] = '--type_img';
        }

        if (in_array("a_href", $types)) {
            $arguments[] = '--a_href';
        }

        if (in_array("a_data_fancybox", $types)) {
            $arguments[] = '--a_data_fancybox';
        }

        if (in_array("a_data_image", $types)) {
            $arguments[] = '--a_data_image';
        }

        if (in_array("background", $types)) {
            $arguments[] = '--background_url';
        }

        // Process'i çalıştır
        $process = new Process($arguments);
        $process->setTimeout(300);
        $process->run();

        if (!$process->isSuccessful()) {
            throw new ProcessFailedException($process);
        }

        $endTime = microtime(true); // İşlem tamamlandıktan sonra zaman damgası al

        $executionTime = ($endTime - $startTime); // Geçen süreyi hesapla

        // Dakika ve saniye formatına çevir
        $minutes = floor($executionTime / 60);
        $seconds = floor($executionTime) % 60 + 3;

        $formattedTime = sprintf("%d dk %d saniye", $minutes, $seconds);
        if ($minutes == 0) {
            $formattedTime = sprintf("%d saniye", $seconds);
        }

        $array = json_decode($process->getOutput(), true);

        return [
            'execution_time' => $formattedTime,
            // Süreyi döndür
            'data' => $array
        ];
    }

}
