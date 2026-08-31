<?php

namespace App\Jobs;

use App\Models\Mobix\MobixProductImage;
use Illuminate\Bus\Batchable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;

class ProductImageJob implements ShouldQueue
{
    use Batchable, Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public array $data;

    /**
     * Create a new job instance.
     */
    public function __construct(array $data = [])
    {
        $this->onQueue('productImage');
        $this->data = $data;
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {


        $folder = $this->data['folder'] ?? null;
        $src = $this->data['src'] ?? null;
        $productId = $this->data['product_id'] ?? null;
        $productImageId = $this->data['product_image_id'] ?? null;

        if (!$folder || !$src) {
            Log::error('ProductImageJob: missing folder or src', $this->data);
            return;
        }

        $manager = new ImageManager(new Driver());

        $versions = [
            'mx'     => ['filename' => 'mx-' . $src,  'width' => config('app.crop_orj_img_witdh'), 'height' => config('app.crop_orj_img_height')],
            'normal' => ['filename' => $src,          'width' => config('app.crop_big_img_witdh'), 'height' => config('app.crop_big_img_height')],
            'min'    => ['filename' => 'min-' . $src, 'width' => config('app.crop_min_img_witdh'), 'height' => config('app.crop_min_img_height')],
        ];

        $dimensions = [];

        foreach ($versions as $key => $version) {
            $path = storage_path('app/public/' . $folder . '/' . $version['filename']);

            if (!file_exists($path)) {
                continue;
            }

            try {
                $image = $manager->decodePath($path);

                $resized = $this->resize(
                    $image,
                    $image->width(),
                    $image->height(),
                    $version['width'],
                    $version['height']
                );

                $resized->encodeUsingFileExtension('webp', 95)->save($path);

                // ✅ save sonrası dosyayı diskten oku, cache'i temizle, gerçek boyutu al
                clearstatcache(true, $path);
                $bytes = filesize($path);

                $dimensions[$key] = [
                    'width'      => $resized->width(),
                    'height'     => $resized->height(),
                    'size_bytes' => $bytes,
                    'size_kb'    => round($bytes / 1024, 2),
                ];
            } catch (\Throwable $e) {
                Log::error('ProductImageJob: resize failed', [
                    'file' => $version['filename'],
                    'path' => $path,
                    'product_id' => $productId,
                    'product_image_id' => $productImageId,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        if ($productImageId && !empty($dimensions)) {
            $update = [];

            if (isset($dimensions['mx'])) {
                $update['orjinal_width']     = $dimensions['mx']['width'];
                $update['orjinal_height']    = $dimensions['mx']['height'];
                $update['orjinal_size']   = $dimensions['mx']['size_kb'];
            }

            if (isset($dimensions['normal'])) {
                $update['width']     = $dimensions['normal']['width'];
                $update['height']    = $dimensions['normal']['height'];
                $update['size']   = $dimensions['normal']['size_kb'];
            }

            $update['version'] = time();

            MobixProductImage::where('id', $productImageId)->update($update);
        }

        Log::info('ProductImageJob: processed', [
            'product_id' => $productId,
            'folder' => $folder,
            'src' => $src,
        ]);
    }

    /**
     * Resmi yatay/dikey yönelimine göre uzun kenara göre ölçeklendir.
     */
    private function resize($image, int $width, int $height, int $maxWidth, int $maxHeight)
    {
        if ($width > $height) {
            return $image->scaleDown(width: $maxWidth);
        }

        return $image->scaleDown(height: $maxHeight);
    }
}
