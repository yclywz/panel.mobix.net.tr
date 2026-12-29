<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class MobixProductImage extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_product_image';
    protected $fillable = [
        'old_id',
        'product_id',
        'folder',
        'code',
        'src',
        'width',
        'height',
        'orjinal',
        'orjinal_size',
        'orjinal_width',
        'orjinal_height',
        'sort',
    ];

    protected $appends = ['min_src'];

    protected function buildUrl(string $filename): string
    {
        $path = ltrim(trim((string) $this->folder, '/') . '/' . ltrim($filename, '/'), '/');
        $path = preg_replace('#/+#', '/', $path);

        if ($this->cdn == 1) {
            return rtrim(config('app.mx_cdn'), '/') . '/' . $path;
        }

        return Storage::disk('public')->url($path);
    }


    public function minSrc(): Attribute
    {
        return Attribute::make(get: fn() => $this->src ? $this->buildUrl('min-' . $this->src) : null);
    }
    public function fullSrc(): Attribute
    {
        return Attribute::make(get: fn() => $this->src ? $this->buildUrl( $this->src) : null);
    }
}
